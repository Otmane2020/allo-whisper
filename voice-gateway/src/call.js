import { execFile } from "node:child_process";
import { normalizePhone } from "./phone.js";
import { isBusinessOpen } from "./hours.js";
import { promisify } from "node:util";

import { buildAgentSettings } from "./agent-settings.js";
import { VoiceSpeedUp } from "./speed.js";
import { decodeMulaw, encodeMulaw } from "./voice-codec.js";
import { CallMetrics, persistMetrics } from "./call-metrics.js";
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
    this.metrics = new CallMetrics(this.channelId);
    this.events = Promise.resolve();
    this.reserved = false;
    this.hangupTimer = null;
  }

  postEvent(payload) {
    this.events = this.events.then(() => postVoiceEvent(this.cfg, payload)).catch(() => false);
    return this.events;
  }

  async start() {
    const callId = this.channelId;
    this.state.activeCalls += 1;
    this.reserved = true;
    try {
      // 1. Identification de l'entreprise selon le numéro OVH composé.
      this.businessId = await lookupBusiness(this.cfg, this.calledNumber).catch(() => null);
      this.metrics.mark("lookup_done");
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

      this.metrics.mark("config_done");
      this.openNow = isBusinessOpen(this.config.agent_settings?.hours);
      if (this.openNow === false) {
        this.config = { ...this.config, greeting_message: this.config.agent_settings?.afterHoursMessage || this.config.after_hours_message || this.config.greeting_message };
      }
      void this.postEvent({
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
      // Hold music is prepared only when transferring: never delay the greeting.
      if (this.finished) return;
      this.rtp.reset();
      this.rtp.pauseOutput();
      this.rtp.onAgentPacket = () => this.metrics.mark("first_audio_sent");

      // 4. Pont audio : canal appelant + canal RTP externe vers Deepgram.
      const bridge = await this.ari.createBridge();
      this.bridgeId = bridge.id;
      await this.ari.addToBridge(this.bridgeId, callId);
      const agentChannel = await this.ari.externalMedia(`${this.cfg.rtp.host}:${this.cfg.rtp.port}`);
      this.agentChannelId = agentChannel.id;
      const address = await this.ari.request("GET", `/channels/${this.agentChannelId}/variable?variable=UNICASTRTP_LOCAL_ADDRESS`);
      const port = await this.ari.request("GET", `/channels/${this.agentChannelId}/variable?variable=UNICASTRTP_LOCAL_PORT`);
      this.rtp.setRemote(address.value, port.value);
      await this.ari.addToBridge(this.bridgeId, this.agentChannelId);
      this.metrics.mark("bridge_ready");
      const outsideHuman = this.openNow === false && this.config.agent_settings?.afterHoursMode === "transfert";
      const directHuman = outsideHuman || (this.config.answer_mode === "off_hours" && this.openNow === true);
      const overflow = this.config.answer_mode === "overflow";
      if (directHuman || overflow) {
        const number = normalizePhone((outsideHuman ? this.config.agent_settings.afterHoursNumber : null) || this.config.fallback_number || this.config.transfer_number || this.config.agent_settings?.transfers?.[0]?.number || "");
        if (!number) throw new Error("Mode de réponse nécessitant un numéro humain configuré");
        const wait = directHuman ? 30 : Math.max(1, Math.min(120, Number(this.config.overflow_seconds) || 20));
        let leg;
        const answered = new Promise(resolve => { this.humanReady = () => resolve(true); this.humanTimer = setTimeout(() => resolve(false), wait * 1000); });
        try { leg = await this.ari.originateTransfer(number, `transfer,${this.bridgeId}`); }
        catch { this.humanReady = null; clearTimeout(this.humanTimer); }
        const connected = leg ? await answered : false;
        clearTimeout(this.humanTimer); this.humanReady = null;
        if (connected || this.finished) return;
        if (leg?.id) await this.ari.hangup(leg.id);
        if (directHuman) { await this.end("conseiller_indisponible"); return; }
      }

      // 5. Session Deepgram Voice Agent : le message d'accueil est prononcé
      //    automatiquement (agent.greeting), puis la conversation commence.
      this.dg = new DeepgramAgentSession({
        apiKey: this.cfg.deepgramApiKey,
        settings: buildAgentSettings(this.config),
      });
      this.wireDeepgram(callId);
      if (this.openNow === false && this.config.agent_settings?.afterHoursMode === "message") this.pendingHangup = true;
      this.rtp.onAudio = (pcm) => this.dg?.sendAudio(pcm);
      await this.dg.connect();
      if (this.finished) { this.dg.close(); return; }
      this.metrics.mark("deepgram_ready");
      await this.ari.answer(callId);
      this.metrics.mark("answered");
      this.rtp.resumeOutput();
      this.state.deepgramOk = true;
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
    const speed = new VoiceSpeedUp(this.config.voice_speed ?? this.config.speech_rate ?? 1.08);
    const mulaw = buildAgentSettings(this.config).audio.output.encoding === "mulaw";
    const send = pcm => { if (pcm.length) this.rtp.pushAudio(mulaw ? encodeMulaw(pcm) : pcm); };
    this.dg.on("audio", audio => {
      if (this.finished) return;
      this.metrics.mark("first_audio_received");
      send(speed.process(mulaw ? decodeMulaw(audio) : audio));
    });
    this.dg.on("latency", report => this.metrics.latency(report));
    this.dg.on("thinking", () => this.metrics.mark("first_thinking"));
    // Interruption naturelle : le client parle, l'agent s'arrête aussitôt.
    this.dg.on("speechStarted", () => {
      this.metrics.interruptions += 1;
      speed.reset(); this.rtp.clearAudio();
      this.pendingHangup = false;
      clearTimeout(this.hangupTimer);
    });
    this.dg.on("text", (role, content) => {
      this.turns += 1;
      void this.postEvent({
        event: "message",
        call_id: callId,
        business_id: this.businessId ?? undefined,
        role: role === "user" ? "caller" : "assistant",
        content,
      });
    });
    this.dg.on("audioDone", () => {
      send(speed.flush());
      this.rtp.flushAudio?.();
      if (this.pendingHangup) {
        void this.rtp.waitForDrain().then(() => {
          if (this.pendingHangup && !this.finished) return this.end("fin_normale");
        });
      }
    });
    this.dg.on("functionCall", (name, id, args) => {
      if (name === "transfer_to_human") {
        void this.transferToHuman(id, args);
      } else if (name === "end_call") {
        this.dg.sendFunctionResponse(id, "ok");
        // On raccroche après la dernière phrase prononcée (garde-fou à 15 s).
        this.pendingHangup = true;
        this.hangupTimer = setTimeout(() => void this.end("fin_normale"), 15000);
      }
    });
    this.dg.on("error", () => {
      this.state.deepgramOk = false;
    });
    this.dg.on("close", () => {
      if (!this.finished && !this.transferred) {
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

  async transferToHuman(functionCallId, args = {}) {
    try { if (typeof args === "string") args = JSON.parse(args); } catch { args = {}; }
    const allowed = [this.config.transfer_number, ...(this.config.agent_settings?.transfers ?? []).map(x => x.number)].map(x => normalizePhone(x ?? "")).filter(Boolean);
    const requested = normalizePhone(args?.number ?? "");
    const number = requested ? (allowed.includes(requested) ? requested : null) : allowed[0];
    if (!number) {
      this.dg.sendFunctionResponse(
        functionCallId,
        "Aucun numéro de transfert configuré : propose un rappel au client.",
      );
      return;
    }
    await this.prepareHoldMusic().catch(err => warn("Musique d'attente indisponible", { message: err.message }));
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
    if (this.finished) { await this.ari.hangup(humanChannelId); return; }
    await this.ari.answer(this.channelId);
    if (this.transferPlaybackId) await this.ari.stopPlayback(this.transferPlaybackId);
    await this.ari.addToBridge(this.bridgeId, humanChannelId).catch(() => null);
    // L'agent IA se retire de la conversation.
    this.transferred = true;
    this.humanChannelId = humanChannelId;
    this.humanReady?.();
    this.dg?.close();
    if (this.agentChannelId) await this.ari.hangup(this.agentChannelId);
    info("Transfert réussi vers un humain", { call: this.channelId });
  }

  async end(reason) {
    if (this.finished) return;
    this.finished = true;
    this.humanReady?.();
    clearTimeout(this.humanTimer);
    clearTimeout(this.hangupTimer);
    const metrics = this.metrics.snapshot(reason, this.rtp.stats);
    this.state.lastCallMetrics = metrics;
    info("Mesures appel", metrics);
    void persistMetrics(metrics).catch(err => warn("Tracking non persiste", { message: err.message }));
    this.rtp.reset();
    this.dg?.close();
    if (this.agentChannelId) await this.ari.hangup(this.agentChannelId);
    await this.ari.hangup(this.channelId);
    if (this.humanChannelId) await this.ari.hangup(this.humanChannelId);
    if (this.bridgeId) await this.ari.destroyBridge(this.bridgeId);
    if (this.reserved) this.state.activeCalls = Math.max(0, this.state.activeCalls - 1);
    const durationSeconds = Math.round((Date.now() - this.startedAt) / 1000);
    this.state.lastCall = { id: this.channelId, at: new Date().toISOString() };
    await this.postEvent({
      event: "call_ended",
      call_id: this.channelId,
      business_id: this.businessId ?? undefined,
      duration_seconds: durationSeconds,
      summary: `Appel ${reason === "fin_normale" ? "terminé normalement" : `terminé (${reason})`} — ${this.turns} échanges, ${durationSeconds} s. Démarrage : ${metrics.startup_ms.answered ?? "inconnu"} ms ; réponse moyenne Deepgram : ${metrics.response_avg_ms ?? "non mesurée"} ms ; interruptions : ${metrics.interruptions}.`,
    });
    info("Appel terminé", { call: this.channelId, reason, durationSeconds });
  }
}
