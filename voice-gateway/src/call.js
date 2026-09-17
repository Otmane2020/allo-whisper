import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { buildAgentSettings } from "./agent-settings.js";
import { downloadToFile, fetchTelephonyConfig, lookupBusiness, postVoiceEvent } from "./alloclient.js";
import { DeepgramAgentSession } from "./deepgram.js";
import { error as logError, info, warn } from "./logger.js";

const execFileAsync = promisify(execFile);

// Configuration de secours si AlloClient est injoignable ou si le numéro OVH
// n'est pas rattaché à une entreprise : l'appel est tout de même décroché.
const FALLBACK_CONFIG = {
  greeting_message:
    "Bonjour et bienvenue. Je suis votre assistante virtuelle. Comment puis-je vous aider aujourd'hui ?",
  voice_gender: "femme",
  hold_message: "Un instant, je consulte votre dossier.",
  hold_music: { type: "none", url: null, volume: 0.5, loop: true },
  transfer_number: null,
  answer_mode: "always",
  overflow_seconds: 20,
  fallback_number: null,
  response_delay_seconds: 0,
};

/**
 * Orchestration d'un appel entrant :
 * numéro OVH composé -> entreprise AlloClient -> sa configuration -> délai de
 * sonnerie -> décroché -> pont RTP -> Deepgram Voice Agent (accueil,
 * conversation, interruption naturelle) -> transfert humain ou fin d'appel.
 */
export class CallSession {
  constructor({ ari, cfg, rtp, channel, calledNumber, state }) {
    this.ari = ari;
    this.cfg = cfg;
    this.rtp = rtp;
    this.state = state;
    this.channelId = channel.id;
    this.caller = channel.caller?.number ?? "inconnu";
    this.calledNumber = calledNumber;
    this.businessId = null;
    this.config = FALLBACK_CONFIG;
    this.bridgeId = null;
    this.agentChannelId = null;
    this.dg = null;
    this.startedAt = Date.now();
    this.turns = 0;
    this.finished = false;
    this.pendingHangup = false;
    this.transferPlaybackId = null;
  }

  async start() {
    const callId = this.channelId;
    try {
      // 1. Identification de l'entreprise selon le numéro OVH composé.
      this.businessId = await lookupBusiness(this.cfg, this.calledNumber).catch(() => null);
      if (this.businessId) {
        this.state.businessId = this.businessId;
        try {
          this.config = await fetchTelephonyConfig(this.cfg, this.businessId);
        } catch (err) {
          warn("Configuration AlloClient indisponible, valeurs par défaut", { message: err.message });
        }
      } else {
        warn("Numéro OVH inconnu d'AlloClient, configuration par défaut", { to: this.calledNumber });
      }

      await postVoiceEvent(this.cfg, {
        event: "call_started",
        call_id: callId,
        business_id: this.businessId ?? undefined,
        from: this.caller,
        to: this.calledNumber,
        direction: "inbound",
      });

      // 2. Sonnerie avant décroché, selon le délai choisi par le client.
      const delay = Number(this.config.response_delay_seconds ?? 0);
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay * 1000));

      // 3. Musique d'attente : téléchargée depuis AlloClient et convertie en
      //    WAV mono 8 kHz lisible par Asterisk.
      await this.prepareHoldMusic().catch((err) => warn("Musique d'attente indisponible", { message: err.message }));

      await this.ari.answer(callId);

      // 4. Pont audio : canal appelant + canal RTP externe vers Deepgram.
      const bridge = await this.ari.createBridge();
      this.bridgeId = bridge.id;
      await this.ari.addToBridge(this.bridgeId, callId);
      const agentChannel = await this.ari.externalMedia(`${this.cfg.rtp.host}:${this.cfg.rtp.port}`);
      this.agentChannelId = agentChannel.id;
      await this.ari.addToBridge(this.bridgeId, this.agentChannelId);

      // 5. Session Deepgram Voice Agent : le message d'accueil est prononcé
      //    automatiquement (agent.greeting), puis la conversation commence.
      this.dg = new DeepgramAgentSession({
        apiKey: this.cfg.deepgramApiKey,
        settings: buildAgentSettings(this.config),
      });
      this.wireDeepgram(callId);
      this.rtp.onAudio = (pcm) => this.dg?.sendAudio(pcm);
      await this.dg.connect();
      this.state.deepgramOk = true;
      this.state.activeCalls += 1;
      info("Appel en cours", { call: callId, from: this.caller, to: this.calledNumber });
    } catch (err) {
      logError("Échec de l'appel", { call: callId, message: err.message });
      this.state.deepgramOk = false;
      // IA indisponible : si un numéro de secours est configuré, l'appel est
      // transféré vers un humain au lieu d'être raccroché.
      if (await this.failToFallback()) return;
      await this.end("erreur");
    }
  }

  // Bascule l'appel vers le numéro de secours du client quand l'IA ne répond
  // plus. Renvoie true si le transfert a été initié (l'appel reste en vie).
  async failToFallback() {
    const number = (this.config.fallback_number ?? "").replace(/\s/g, "");
    if (!number || !this.bridgeId) return false;
    try {
      if (this.agentChannelId) await this.ari.hangup(this.agentChannelId).catch(() => null);
      await this.ari.originateTransfer(number, `transfer,${this.bridgeId}`);
      info("Bascule vers le numéro de secours", { call: this.channelId });
      await postVoiceEvent(this.cfg, {
        event: "message",
        call_id: this.channelId,
        business_id: this.businessId ?? undefined,
        role: "assistant",
        content: "Agent indisponible : appel basculé vers le numéro de secours.",
      }).catch(() => null);
      return true;
    } catch (err) {
      logError("Bascule de secours impossible", { message: err.message });
      return false;
    }
  }

  wireDeepgram(callId) {
    this.dg.on("audio", (pcm) => this.rtp.pushAudio(pcm));
    // Interruption naturelle : le client parle, l'agent s'arrête aussitôt.
    this.dg.on("speechStarted", () => this.rtp.clearAudio());
    this.dg.on("text", (role, content) => {
      this.turns += 1;
      void postVoiceEvent(this.cfg, {
        event: "message",
        call_id: callId,
        business_id: this.businessId ?? undefined,
        role: role === "user" ? "caller" : "assistant",
        content,
      });
    });
    this.dg.on("audioDone", () => {
      if (this.pendingHangup) void this.end("fin_normale");
    });
    this.dg.on("functionCall", (name, id) => {
      if (name === "transfer_to_human") {
        void this.transferToHuman(id);
      } else if (name === "end_call") {
        this.dg.sendFunctionResponse(id, "ok");
        // On raccroche après la dernière phrase prononcée (garde-fou à 15 s).
        this.pendingHangup = true;
        setTimeout(() => void this.end("fin_normale"), 15000);
      }
    });
    this.dg.on("error", () => {
      this.state.deepgramOk = false;
    });
    this.dg.on("close", () => {
      if (!this.finished) {
        void (async () => {
          this.state.deepgramOk = false;
          if (!(await this.failToFallback())) await this.end("deepgram_ferme");
        })();
      }
    });
  }

  async prepareHoldMusic() {
    const music = this.config.hold_music;
    if (!music || music.type === "none" || !music.url) return;
    const source = `${this.cfg.soundsDir}/hold-source`;
    const target = `${this.cfg.soundsDir}/hold.wav`;
    await downloadToFile(music.url, source);
    // Conversion en format téléphonie : WAV mono 8 kHz PCM.
    await execFileAsync("ffmpeg", ["-y", "-i", source, "-ac", "1", "-ar", "8000", "-f", "wav", target], {
      timeout: 30000,
    });
  }

  async transferToHuman(functionCallId) {
    const number = (this.config.transfer_number ?? "").replace(/\s/g, "");
    if (!number) {
      this.dg.sendFunctionResponse(
        functionCallId,
        "Aucun numéro de transfert configuré : propose un rappel au client.",
      );
      return;
    }
    this.dg.sendFunctionResponse(functionCallId, "Transfert en cours.");
    this.dg.injectAgentMessage(this.config.hold_message);
    // Musique d'attente pendant la composition du numéro humain.
    const playback = await this.ari.playOnBridge(this.bridgeId, "sound:alloclient/hold").catch(() => null);
    this.transferPlaybackId = playback?.id ?? null;
    try {
      await this.ari.originateTransfer(number, `transfer,${this.bridgeId}`);
    } catch (err) {
      logError("Transfert impossible", { message: err.message });
      if (this.transferPlaybackId) await this.ari.stopPlayback(this.transferPlaybackId);
      this.dg.injectAgentMessage("Le transfert a échoué. Présente tes excuses au client et propose un rappel.");
    }
  }

  // Appelé quand l'humain décroche (StasisStart avec l'argument "transfer").
  async onTransferAnswered(humanChannelId) {
    if (this.transferPlaybackId) await this.ari.stopPlayback(this.transferPlaybackId);
    await this.ari.addToBridge(this.bridgeId, humanChannelId).catch(() => null);
    // L'agent IA se retire de la conversation.
    this.dg?.close();
    if (this.agentChannelId) await this.ari.hangup(this.agentChannelId);
    info("Transfert réussi vers un humain", { call: this.channelId });
  }

  async end(reason) {
    if (this.finished) return;
    this.finished = true;
    this.dg?.close();
    if (this.agentChannelId) await this.ari.hangup(this.agentChannelId);
    await this.ari.hangup(this.channelId);
    if (this.bridgeId) await this.ari.destroyBridge(this.bridgeId);
    this.state.activeCalls = Math.max(0, this.state.activeCalls - 1);
    const durationSeconds = Math.round((Date.now() - this.startedAt) / 1000);
    this.state.lastCall = { id: this.channelId, at: new Date().toISOString() };
    await postVoiceEvent(this.cfg, {
      event: "call_ended",
      call_id: this.channelId,
      business_id: this.businessId ?? undefined,
      duration_seconds: durationSeconds,
      summary: `Appel ${reason === "fin_normale" ? "terminé normalement" : `terminé (${reason})`} — ${this.turns} échanges, ${durationSeconds} s.`,
    });
    info("Appel terminé", { call: this.channelId, reason, durationSeconds });
  }
}
