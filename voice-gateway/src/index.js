import {
  claimCallbackJob,
  completeCallbackJob,
  lookupBusiness,
  postVoiceEvent,
} from "./alloclient.js";
import { AriClient } from "./ari.js";
import { isOvhRegistered } from "./ami.js";
import { CallSession } from "./call.js";
import { loadConfig } from "./config.js";
import { startHealthServer } from "./health.js";
import { info, warn } from "./logger.js";
import { normalizePhone } from "./phone.js";
import { RtpBridge } from "./media-bridge.js";

const cfg = loadConfig();

const state = {
  startedAt: Date.now(),
  activeCalls: 0,
  deepgramOk: false,
  ovhRegistered: false,
  businessId: null,
  lastCall: null,
  serviceStatus: {},
};
cfg.onServiceStatus = (service, reachable) => {
  state.serviceStatus[service] = { at: Date.now(), reachable };
};
const serviceStatus = (service) => {
  const value = state.serviceStatus[service];
  return !value || Date.now() - value.at > 180000
    ? "unknown"
    : value.reachable
      ? "reachable"
      : "unavailable";
};

const rtp = new RtpBridge({ host: cfg.rtp.host, port: cfg.rtp.port });
rtp.start();

const ari = new AriClient(cfg.ari);
const sessions = new Map();

ari.on("StasisStart", (msg) => {
  const [scenario, ...rest] = msg.args ?? [];
  if (scenario === "inbound") {
    const calledNumber = rest[0] ?? "inconnu";
    const callPurpose = rest[1] || null;
    if (state.activeCalls >= 1) {
      warn("Appel simultané refusé (passerelle mono-appel)", { from: msg.channel?.caller?.number });
      void ari.hangup(msg.channel.id);
      return;
    }
    const session = new CallSession({
      ari,
      cfg,
      rtp,
      channel: msg.channel,
      calledNumber,
      callPurpose,
      state,
    });
    sessions.set(msg.channel.id, session);
    void session.start();
  } else if (scenario === "transfer") {
    // L'humain a décroché : on l'ajoute au pont et l'agent IA se retire.
    const bridgeId = rest[0];
    const session = [...sessions.values()].find((s) => s.bridgeId === bridgeId);
    void ari.answer(msg.channel.id).then(() => session?.onTransferAnswered(msg.channel.id));
  } else if (scenario === "transfer-failed") {
    // Le Dial vers l'humain n'a pas abouti : l'agent IA a déjà été informé.
    warn("Le transfert vers l'humain n'a pas abouti");
  }
  // Sans argument : canal RTP externe (externalMedia), rien à faire.
});

ari.on("StasisEnd", (msg) => {
  const session = sessions.get(msg.channel.id);
  if (session) {
    sessions.delete(msg.channel.id);
    void session.end("raccroché");
  }
});
ari.on("ChannelDestroyed", (msg) => {
  for (const session of sessions.values())
    void session
      .onHumanUnavailable(msg.channel.id)
      .catch(() => warn("Nettoyage du transfert échoué"));
});

ari.connect();

// Enregistrement OVH vérifié périodiquement via AMI.
const checkRegistration = async () => {
  state.ovhRegistered = await isOvhRegistered(cfg.ami);
};
void checkRegistration();
setInterval(() => void checkRegistration(), 30000);

// Identification de l'entreprise à partir du numéro de la ligne. Tant qu'elle
// échoue (AlloClient indisponible au démarrage, publication en cours…), elle
// est retentée à chaque battement : sans cela la passerelle resterait
// silencieuse jusqu'à un redémarrage manuel.
export const resolveBusinessId = async (deps) => {
  const { cfg: config, state: st, lookup = lookupBusiness, warn: log = warn } = deps;
  if (st.businessId) return st.businessId;
  try {
    const id = await lookup(config, config.ovhSipUsername);
    if (id) {
      st.businessId = id;
      return id;
    }
    log(
      "Ce numéro n'est rattaché à aucune entreprise AlloClient (renseignez-le dans Configuration → Téléphonie).",
    );
  } catch (err) {
    log("Identification de l'entreprise impossible, nouvelle tentative plus tard", {
      message: err.message,
    });
  }
  return null;
};

// Signal de vie vers AlloClient (page « Passerelle vocale » du tableau de bord).
const heartbeat = async () => {
  if (!(await resolveBusinessId({ cfg, state }))) return;
  const ok = await postVoiceEvent(cfg, {
    event: "gateway_status",
    business_id: state.businessId,
    asterisk_ok: ari.connected,
    line_registered: state.ovhRegistered,
    ovh_registered: state.ovhRegistered,
    deepgram_ok: state.deepgramOk,
    last_call_id: state.lastCall?.id,
    last_call_at: state.lastCall?.at,
    diagnostics: {
      active_calls: state.activeCalls,
      metrics_call_id: state.lastCallMetrics?.call_id ?? null,
      first_audio_sent_ms: state.lastCallMetrics?.startup_ms?.first_audio_sent ?? null,
      response_avg_ms: state.lastCallMetrics?.response_avg_ms ?? null,
      response_p95_ms: state.lastCallMetrics?.response_p95_ms ?? null,
      interruptions: state.lastCallMetrics?.interruptions ?? null,
      audio_queue_max_ms: state.lastCallMetrics?.audio?.maxQueueMs ?? null,
      end_reason: state.lastCallMetrics?.reason ?? null,
    },
  });
  cfg.onServiceStatus("alloclient", ok);
};

// Identification de l'entreprise dès le démarrage grâce au numéro OVH de la
// ligne : le premier signal de vie part sans attendre le premier appel.
lookupBusiness(cfg, cfg.ovhSipUsername)
  .then((id) => {
    if (id) {
      state.businessId = id;
      void heartbeat();
    } else {
      warn(
        "Ce numéro OVH n'est rattaché à aucune entreprise AlloClient (renseignez-le dans Configuration → Téléphonie).",
      );
    }
  })
  .catch((err) => warn("Identification initiale impossible", { message: err.message }));

setInterval(() => void heartbeat(), cfg.heartbeatSeconds * 1000);

// Appel sortant de test demandé depuis AlloClient : on compose le numéro du
// client via la ligne OVH, puis l'appel suit le parcours entrant classique
// (décroché, pont RTP, agent Deepgram).
const originate = async ({ to, phoneNumber, ovhNumber, callPurpose }) => {
  if (!ari.connected) throw new Error("Le service téléphonique est indisponible");
  if (state.activeCalls >= 1)
    throw new Error("Un appel est déjà en cours, réessayez dans un instant");
  if (!state.ovhRegistered) throw new Error("La ligne téléphonique n'est pas disponible");
  const number = normalizePhone(to ?? "");
  if (!/^\+\d{10,14}$/.test(number)) throw new Error("Numéro de téléphone invalide");
  const calledNumber = normalizePhone(phoneNumber ?? ovhNumber ?? "") || cfg.ovhSipUsername;
  const appArgs = callPurpose
    ? `inbound,${calledNumber},${callPurpose}`
    : `inbound,${calledNumber}`;
  await ari.originateCall(number, appArgs, calledNumber);
  info("Appel sortant de test lancé", { to: number, callPurpose: callPurpose ?? null });
  return { to: number };
};

let callbackPollBusy = false;
const pollCallbackJobs = async () => {
  if (callbackPollBusy || state.activeCalls >= 1) return;
  callbackPollBusy = true;
  let job;
  try {
    job = await claimCallbackJob(cfg);
    if (!job) return;
    try {
      await originate(job);
      await completeCallbackJob(cfg, job.id, true);
    } catch (err) {
      await completeCallbackJob(cfg, job.id, false, err.message).catch(() => {});
      warn("Rappel public impossible", { message: err.message });
    }
  } catch (err) {
    warn("File de rappels injoignable", { message: err.message });
  } finally {
    callbackPollBusy = false;
  }
};

setInterval(() => void pollCallbackJobs(), 2000);
setTimeout(() => void pollCallbackJobs(), 500);

startHealthServer({
  getDiagnostics: () => state.lastCallMetrics ?? null,
  port: cfg.healthPort,
  secret: cfg.gatewaySecret,
  onOriginate: originate,
  getStatus: () => ({
    status: ari.connected && state.ovhRegistered ? "ok" : "degraded",
    asterisk: ari.connected ? "connected" : "disconnected",
    ovhSip: state.ovhRegistered ? "registered" : "unregistered",
    deepgram: serviceStatus("deepgram"),
    openrouter: cfg.voiceEngine === "openrouter" ? serviceStatus("openrouter") : "not_configured",
    alloclient: serviceStatus("alloclient"),
    voice_engine: cfg.voiceEngine,
    ok: true,
    uptime_seconds: Math.round((Date.now() - state.startedAt) / 1000),
    asterisk_ari: ari.connected,
    ovh_registered: state.ovhRegistered,
    deepgram_ok: state.deepgramOk,
    active_calls: state.activeCalls,
    last_call: state.lastCall,
  }),
});

process.on("SIGTERM", () => process.exit(0));
info("Passerelle vocale AlloClient démarrée", {
  rtp_port: cfg.rtp.port,
  health_port: cfg.healthPort,
});
