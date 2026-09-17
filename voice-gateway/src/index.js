import { lookupBusiness, postVoiceEvent } from "./alloclient.js";
import { AriClient } from "./ari.js";
import { isOvhRegistered } from "./ami.js";
import { CallSession } from "./call.js";
import { loadConfig } from "./config.js";
import { startHealthServer } from "./health.js";
import { info, warn } from "./logger.js";
import { RtpBridge } from "./media-bridge.js";

const cfg = loadConfig();

const state = {
  startedAt: Date.now(),
  activeCalls: 0,
  deepgramOk: false,
  ovhRegistered: false,
  businessId: null,
  lastCall: null,
};

const rtp = new RtpBridge({ host: cfg.rtp.host, port: cfg.rtp.port });
rtp.start();

const ari = new AriClient(cfg.ari);
const sessions = new Map();

ari.on("StasisStart", (msg) => {
  const [scenario, ...rest] = msg.args ?? [];
  if (scenario === "inbound") {
    const calledNumber = rest[0] ?? "inconnu";
    if (state.activeCalls >= 1) {
      warn("Appel simultané refusé (passerelle mono-appel)", { from: msg.channel?.caller?.number });
      void ari.hangup(msg.channel.id);
      return;
    }
    const session = new CallSession({ ari, cfg, rtp, channel: msg.channel, calledNumber, state });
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

ari.connect();

// Enregistrement OVH vérifié périodiquement via AMI.
const checkRegistration = async () => {
  state.ovhRegistered = await isOvhRegistered(cfg.ami);
};
void checkRegistration();
setInterval(() => void checkRegistration(), 30000);

// Signal de vie vers AlloClient (page « Passerelle vocale » du tableau de bord).
const heartbeat = async () => {
  if (!state.businessId) return;
  await postVoiceEvent(cfg, {
    event: "gateway_status",
    business_id: state.businessId,
    asterisk_ok: ari.connected,
    ovh_registered: state.ovhRegistered,
    deepgram_ok: state.deepgramOk,
    last_call_id: state.lastCall?.id,
    last_call_at: state.lastCall?.at,
    diagnostics: { active_calls: state.activeCalls },
  });
};

// Identification de l'entreprise dès le démarrage grâce au numéro OVH de la
// ligne : le premier signal de vie part sans attendre le premier appel.
lookupBusiness(cfg, cfg.ovhSipUsername)
  .then((id) => {
    if (id) {
      state.businessId = id;
      void heartbeat();
    } else {
      warn("Ce numéro OVH n'est rattaché à aucune entreprise AlloClient (renseignez-le dans Configuration → Téléphonie).");
    }
  })
  .catch((err) => warn("Identification initiale impossible", { message: err.message }));

setInterval(() => void heartbeat(), cfg.heartbeatSeconds * 1000);

startHealthServer({
  port: cfg.healthPort,
  getStatus: () => ({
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
info("Passerelle vocale AlloClient démarrée", { rtp_port: cfg.rtp.port, health_port: cfg.healthPort });
