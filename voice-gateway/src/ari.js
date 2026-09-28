import WebSocket from "ws";

import { error as logError, info, warn } from "./logger.js";

/**
 * Formats de numérotation à tenter sur la ligne OVH, dans l'ordre. Certains
 * opérateurs (dont OVH) rejettent le format international avec « + » : on
 * essaie donc d'abord le format national français, puis 00…, puis +…
 */
export function dialTargets(number) {
  const candidates = [
    number.startsWith("+33") ? `0${number.slice(3)}` : null,
    number.startsWith("+") ? `00${number.slice(1)}` : null,
    number,
  ].filter(Boolean);
  return [...new Set(candidates)];
}

/**
 * Client ARI (Asterisk REST Interface) : REST pour les actions (décrocher,
 * pont, canal RTP externe, transfert) et WebSocket pour les événements
 * Stasis. Reconnexion automatique en cas de perte d'Asterisk.
 */

export class AriClient {
  constructor({ url, wsUrl, user, password, app }) {
    this.url = url;
    this.wsUrl = wsUrl;
    this.user = user;
    this.password = password;
    this.app = app;
    this.auth = Buffer.from(`${user}:${password}`).toString("base64");
    this.ws = null;
    this.connected = false;
    this.listeners = {
      StasisStart: [],
      StasisEnd: [],
      ChannelStateChange: [],
      ChannelHangupRequest: [],
      ChannelDestroyed: [],
    };
  }

  on(event, handler) {
    this.listeners[event]?.push(handler);
    return this;
  }

  async request(method, path, body) {
    const response = await fetch(`${this.url}${path}`, {
      method,
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Basic ${this.auth}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`ARI ${method} ${path} -> ${response.status} ${text}`);
    }
    if (response.status === 204) return null;
    return response.json().catch(() => null);
  }

  answer(channelId) {
    return this.request("POST", `/channels/${channelId}/answer`);
  }

  // null si le canal n'existe plus (appel déjà terminé par l'opérateur).
  getChannel(channelId) {
    return this.request("GET", `/channels/${channelId}`).catch(() => null);
  }

  hangup(channelId) {
    return this.request("DELETE", `/channels/${channelId}`).catch(() => null);
  }

  createBridge() {
    return this.request("POST", "/bridges", { type: "mixing" });
  }

  destroyBridge(bridgeId) {
    return this.request("DELETE", `/bridges/${bridgeId}`).catch(() => null);
  }

  addToBridge(bridgeId, channelId) {
    return this.request("POST", `/bridges/${bridgeId}/addChannel`, { channel: channelId });
  }

  // Canal RTP externe : l'audio de l'appel transite par le socket UDP de la
  // passerelle (G.711 µ-law mono 8 kHz, identique au flux Deepgram).
  externalMedia(externalHost) {
    return this.request("POST", "/channels/externalMedia", {
      app: this.app,
      external_host: externalHost,
      format: "ulaw",
      encapsulation: "rtp",
      transport: "udp",
      connection_type: "client",
      direction: "both",
    });
  }

  playOnBridge(bridgeId, media) {
    return this.request("POST", `/bridges/${bridgeId}/play`, { media });
  }

  stopPlayback(playbackId) {
    return this.request("DELETE", `/playbacks/${playbackId}`).catch(() => null);
  }
  startMoh(bridgeId, mohClass = "alloclient-hold") {
    return this.request("POST", `/bridges/${bridgeId}/moh`, { mohClass });
  }
  stopMoh(bridgeId) {
    return this.request("DELETE", `/bridges/${bridgeId}/moh`).catch(() => null);
  }

  // Variable globale du dialplan (ex. AI_ENABLED lue par alloclient-in).
  setGlobalVar(variable, value) {
    const qs = new URLSearchParams({ variable, value: String(value) });
    return this.request("POST", `/asterisk/variable?${qs}`);
  }

  playOnChannel(channelId, media) {
    return this.request("POST", `/channels/${channelId}/play`, { media });
  }

  // Appel sortant vers le numéro humain via la ligne OVH. L'appel entre dans
  // Stasis avec les appArgs "transfer,<bridgeId>".
  originateTransfer(number, appArgs) {
    return this.request("POST", "/channels", {
      endpoint: `PJSIP/${number}@ovh`,
      app: this.app,
      appArgs,
      timeout: 30,
    });
  }

  // Canal d'écoute seul : le snoop copie les deux sens audio d'un canal
  // existant sans permettre au moniteur d'injecter sa voix dans l'appel.
  snoopChannel(channelId, appArgs) {
    return this.request("POST", `/channels/${channelId}/snoop`, {
      app: this.app,
      appArgs,
      spy: "both",
      whisper: "none",
    });
  }

  // Fait sonner le poste WebRTC de l'opérateur afin de l'ajouter au pont
  // d'écoute séparé. Ce canal ne rejoint jamais le pont du prospect.
  originateOperatorMonitor(appArgs) {
    return this.request("POST", "/channels", {
      endpoint: "PJSIP/operator",
      app: this.app,
      appArgs,
      timeout: 30,
      callerId: "AlloClient Monitor <monitor>",
    });
  }

  // Appel sortant de test (bouton « Être rappelé ») : la ligne OVH appelle le
  // numéro du client, qui entre dans Stasis avec les appArgs
  // "inbound,<numéro OVH>" — il est ensuite traité comme un appel entrant.
  originateCall(number, appArgs, callerId) {
    return this.request("POST", "/channels", {
      endpoint: `PJSIP/${number}@ovh`,
      app: this.app,
      appArgs,
      timeout: 45,
      callerId,
    });
  }

  connect() {
    const credentials = `${encodeURIComponent(this.user)}:${encodeURIComponent(this.password)}`;
    const ws = new WebSocket(`${this.wsUrl}?app=${this.app}&api_key=${credentials}`);
    this.ws = ws;

    ws.on("open", () => {
      this.connected = true;
      info("ARI connecté");
    });

    ws.on("message", (data) => {
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      const handlers = this.listeners[msg.type];
      if (handlers) for (const handler of handlers) handler(msg);
    });

    ws.on("close", () => {
      this.connected = false;
      warn("ARI déconnecté, nouvelle tentative dans 5 s");
      setTimeout(() => this.connect(), 5000);
    });

    ws.on("error", (err) => {
      logError("Erreur ARI", { message: err.message });
      ws.close();
    });
  }
}
