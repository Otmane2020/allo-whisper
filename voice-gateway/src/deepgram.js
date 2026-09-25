import WebSocket from "ws";

import { error as logError, info, warn } from "./logger.js";

/**
 * Session Deepgram Voice Agent : WebSocket bidirectionnel.
 * - On envoie : Settings (au démarrage), audio PCM 16 bits 8 kHz, KeepAlive.
 * - On reçoit : audio agent (binaire), transcriptions, début de parole du
 *   client (interruption naturelle), demandes de fonction, erreurs.
 */
export class DeepgramAgentSession {
  constructor({ apiKey, settings }) {
    this.apiKey = apiKey;
    this.settings = settings;
    this.ws = null;
    this.keepAlive = null;
    this.healthy = false;
    this.intentionalClose = false;
    this.functionNames = new Map();
    this.handlers = {
      audio: [],
      text: [],
      speechStarted: [],
      audioDone: [],
      functionCall: [],
      close: [],
      error: [],
      latency: [],
      thinking: [],
      agentStartedSpeaking: [],
    };
  }

  on(event, handler) {
    this.handlers[event].push(handler);
    return this;
  }

  emit(event, ...args) {
    for (const handler of this.handlers[event]) handler(...args);
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket("wss://agent.deepgram.com/v1/agent/converse", {
        headers: { Authorization: `Token ${this.apiKey}` },
      });
      this.ws = ws;
      const timeout = setTimeout(() => {
        reject(new Error("Deepgram : délai de connexion dépassé"));
      }, 10000);

      ws.on("open", () => {
        ws.send(JSON.stringify(this.settings));
        this.keepAlive = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "KeepAlive" }));
        }, 5000);
      });

      ws.on("message", (data, isBinary) => {
        if (isBinary) {
          this.emit("audio", data);
          return;
        }
        let msg;
        try {
          msg = JSON.parse(data.toString());
        } catch {
          return;
        }
        switch (msg.type) {
          case "SettingsApplied":
            clearTimeout(timeout);
            this.healthy = true;
            info("Session Deepgram prête");
            resolve();
            break;
          case "ConversationText":
            this.emit("text", msg.role, msg.content);
            break;
          case "LatencyReport":
            this.emit("latency", msg);
            break;
          case "AgentThinking":
            this.emit("thinking");
            break;
          case "AgentStartedSpeaking":
            this.emit("agentStartedSpeaking");
            break;
          case "UserStartedSpeaking":
            this.emit("speechStarted");
            break;
          case "AgentAudioDone":
            this.emit("audioDone");
            break;
          case "FunctionCallRequest":
            for (const fn of msg.functions ?? []) {
              if (fn.client_side === false) continue;
              this.functionNames.set(fn.id, {
                name: fn.name,
                thoughtSignature: fn.thought_signature ?? null,
              });
              this.emit("functionCall", fn.name, fn.id, fn.arguments);
            }
            break;
          case "FunctionCallCancelled":
            for (const fn of msg.functions ?? []) this.functionNames.delete(fn.id);
            break;
          case "Warning":
            warn("Avertissement Deepgram", { code: msg.code, description: msg.description });
            break;
          case "Error":
            clearTimeout(timeout);
            reject(new Error(msg.description ?? "erreur Deepgram"));
            logError("Erreur Deepgram", { code: msg.code, description: msg.description });
            this.emit("error", new Error(msg.description ?? "erreur Deepgram"));
            break;
          default:
            break;
        }
      });

      ws.on("close", (code, rawReason) => {
        const reason = rawReason?.toString?.() || "";
        const wasHealthy = this.healthy;
        this.healthy = false;
        reject(new Error(`Deepgram : fermeture avant connexion (${code})`));
        clearTimeout(timeout);
        clearInterval(this.keepAlive);
        if (this.intentionalClose) {
          info("WebSocket Deepgram fermé proprement", { code, wasHealthy });
        } else {
          warn("WebSocket Deepgram fermé", { code, reason, wasHealthy });
        }
        this.emit("close", code, reason);
      });

      ws.on("error", (err) => {
        clearTimeout(timeout);
        logError("WebSocket Deepgram", { message: err.message });
        this.emit("error", err);
        reject(err);
      });
    });
  }

  sendAudio(pcm) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(pcm);
  }

  sendFunctionResponse(id, output) {
    const pending = this.functionNames.get(id);
    if (!pending) return false;
    if (this.ws?.readyState === WebSocket.OPEN) {
      const response = {
        type: "FunctionCallResponse",
        id,
        name: pending.name,
        content: String(output),
      };
      if (pending.thoughtSignature) response.thought_signature = pending.thoughtSignature;
      this.ws.send(JSON.stringify(response));
      this.functionNames.delete(id);
      info("Reponse outil Deepgram envoyee", { id, name: pending.name });
      return true;
    }
    return false;
  }

  injectAgentMessage(message) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "InjectAgentMessage", content: String(message) }));
    }
  }

  close() {
    this.intentionalClose = true;
    clearInterval(this.keepAlive);
    if (this.ws && this.ws.readyState !== WebSocket.CLOSED) this.ws.close();
  }
}

export async function probeDeepgramVoiceAgent({ apiKey, settings, verifySpeech = false }) {
  const probeSettings = structuredClone(settings);
  if (probeSettings.agent) delete probeSettings.agent.greeting;
  const session = new DeepgramAgentSession({ apiKey, settings: probeSettings });
  try {
    await session.connect();
    if (verifySpeech) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error("Deepgram : aucune synthèse vocale reçue pendant le probe")),
          8000,
        );
        timer.unref?.();
        session.on("audio", (audio) => {
          if (!audio?.length) return;
          clearTimeout(timer);
          resolve();
        });
        session.on("error", (err) => {
          clearTimeout(timer);
          reject(err);
        });
        session.injectAgentMessage("Bonjour, test vocal.");
      });
    }
    return true;
  } finally {
    session.close();
  }
}
