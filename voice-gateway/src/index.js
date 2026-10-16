import { createHash } from "node:crypto";
import {
  claimCallbackJob,
  completeCallbackJob,
  fetchProspectContext,
  fetchTelephonyConfig,
  postVoiceEvent,
} from "./alloclient.js";
import { buildAgentSettings } from "./agent-settings.js";
import { AriClient, dialTargets } from "./ari.js";
import { amiCommand, isOvhRegistered } from "./ami.js";
import { resolveBusinessId } from "./business.js";
import { CallSession, prepareTelephonyMusicBed } from "./call.js";
import { buildInboundAppArgs, parseInboundAppArgs } from "./call-context.js";
import { loadConfig } from "./config.js";
import { probeDeepgramVoiceAgent } from "./deepgram.js";
import { startHealthServer } from "./health.js";
import { info, warn } from "./logger.js";
import { normalizePhone } from "./phone.js";
import { isValidColdProspectContext } from "./prospect-context.js";
import { classifyOutboundHangup, monitorStatusFromOutcome } from "./outbound-status.js";
import { RtpBridge } from "./media-bridge.js";

const cfg = loadConfig();

const state = {
  startedAt: Date.now(),
  activeCalls: 0,
  deepgramOk: false,
  deepgramCheckedAt: null,
  ovhRegistered: false,
  businessId: null,
  lastCall: null,
  lastOriginate: null,
  carrierRoutingSync: null,
  prospectOutcomes: new Map(),
  hangupCauses: new Map(),
  outboundChannels: new Map(),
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

const checkDeepgram = async () => {
  try {
    await probeDeepgramVoiceAgent({
      apiKey: cfg.deepgramApiKey,
      settings: buildAgentSettings({}, "cold_prospecting", cfg),
      verifySpeech: state.deepgramCheckedAt === null,
    });
    state.deepgramOk = true;
    state.deepgramCheckedAt = new Date().toISOString();
    cfg.onServiceStatus("deepgram", true);
    info("Deepgram Voice Agent prêt", { checked_at: state.deepgramCheckedAt });
    return true;
  } catch (err) {
    state.deepgramOk = false;
    state.deepgramCheckedAt = new Date().toISOString();
    cfg.onServiceStatus("deepgram", false);
    warn("Deepgram Voice Agent indisponible", {
      checked_at: state.deepgramCheckedAt,
      message: err?.message || "erreur inconnue",
    });
    return false;
  }
};

const rtp = new RtpBridge({ host: cfg.rtp.host, port: cfg.rtp.port });
rtp.start();

const ari = new AriClient(cfg.ari);
const sessions = new Map();
const prospectBriefs = new Map();

const publishOutboundStatus = (meta, status, summary) => {
  if (!meta?.callbackJobId || meta.lastPublishedStatus === status) return;
  meta.lastPublishedStatus = status;
  void postVoiceEvent(cfg, {
    event: "call_status",
    call_id: meta.callbackJobId,
    business_id: meta.businessId ?? undefined,
    call_purpose: meta.callPurpose ?? undefined,
    prospect_id: meta.prospectId ?? undefined,
    status,
    summary,
  }).catch(() => false);
};

const applyOutboundChannelState = (channelId, rawState) => {
  const meta = state.outboundChannels.get(channelId);
  if (!meta || meta.destroyed) return;
  const channelState = String(rawState ?? "").toLowerCase();

  // IMPORTANT : un canal vivant n'implique pas que le téléphone sonne.
  // On n'affiche "Sonnerie" qu'après un vrai état Ring/Ringing reçu d'Asterisk.
  if (channelState === "ring" || channelState === "ringing") {
    if (meta.status !== "ringing") {
      meta.status = "ringing";
      meta.at = Date.now();
      publishOutboundStatus(meta, "sonnerie", "Le téléphone du destinataire sonne.");
    }
    return;
  }

  if (channelState === "up") {
    meta.answered = true;
    meta.status = "answered";
    meta.at = Date.now();
  }
};

const cleanupMonitor = async (session) => {
  if (!session) return;
  const monitorChannelId = session.monitorChannelId;
  const pendingMonitorLegId = session.pendingMonitorLegId;
  const monitorSnoopChannelId = session.monitorSnoopChannelId;
  const monitorBridgeId = session.monitorBridgeId;
  session.monitorChannelId = null;
  session.pendingMonitorLegId = null;
  session.monitorSnoopChannelId = null;
  session.monitorBridgeId = null;
  if (monitorChannelId) await ari.hangup(monitorChannelId).catch(() => null);
  if (pendingMonitorLegId && pendingMonitorLegId !== monitorChannelId)
    await ari.hangup(pendingMonitorLegId).catch(() => null);
  if (monitorSnoopChannelId) await ari.hangup(monitorSnoopChannelId).catch(() => null);
  if (monitorBridgeId) await ari.destroyBridge(monitorBridgeId).catch(() => null);
};

ari.on("ChannelStateChange", (msg) => {
  const channelId = msg.channel?.id;
  if (channelId) applyOutboundChannelState(channelId, msg.channel?.state);
});

ari.on("StasisStart", (msg) => {
  const { scenario, calledNumber, callPurpose, businessId, prospectId, contactNumber, callbackJobId } =
    parseInboundAppArgs(msg.args);
  if (msg.channel?.id) applyOutboundChannelState(msg.channel.id, "Up");
  if (scenario === "monitor") {
    const monitorBridgeId = msg.args?.[1];
    const monitorProspectId = msg.args?.[2];
    const session = [...sessions.values()].find(
      (candidate) =>
        !candidate.finished &&
        candidate.monitorBridgeId === monitorBridgeId &&
        (!monitorProspectId || candidate.prospectId === monitorProspectId),
    );
    if (!session || !monitorBridgeId) {
      void ari.hangup(msg.channel.id);
      return;
    }
    session.pendingMonitorLegId = null;
    session.monitorChannelId = msg.channel.id;
    void ari.addToBridge(monitorBridgeId, msg.channel.id).then(() => {
      info("Écoute live Call Center connectée", {
        prospect_id: session.prospectId,
        call: session.channelId,
      });
    });
    return;
  }
  if (scenario === "monitor-snoop") return;
  if (scenario === "inbound") {
    if (state.activeCalls >= 1) {
      warn("Appel simultané refusé (passerelle mono-appel)", { from: msg.channel?.caller?.number });
      void ari.hangup(msg.channel.id);
      return;
    }
    const prospectContext = prospectId ? prospectBriefs.get(prospectId) ?? null : null;
    if (prospectId) prospectBriefs.delete(prospectId);
    const session = new CallSession({
      ari,
      cfg,
      rtp,
      channel: msg.channel,
      calledNumber,
      callPurpose,
      businessId,
      prospectId,
      prospectContext,
      contactNumber,
      callbackJobId,
      state,
    });
    sessions.set(msg.channel.id, session);
    void session.start();
  } else if (scenario === "transfer") {
    // L'humain a décroché : on l'ajoute au pont et l'agent IA se retire.
    const bridgeId = msg.args?.[1];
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
    void session.end("raccroché").finally(() => cleanupMonitor(session));
  }
});
ari.on("ChannelDestroyed", (msg) => {
  const channelId = msg.channel?.id;
  // Mémorisé pour expliquer un rappel qui ne sonne pas (cause opérateur).
  if (channelId) {
    if (state.hangupCauses.size > 50) state.hangupCauses.clear();
    state.hangupCauses.set(channelId, msg.cause_txt ?? `cause ${msg.cause ?? "inconnue"}`);

    const outboundMeta = state.outboundChannels.get(channelId);
    if (outboundMeta) {
      outboundMeta.destroyed = true;
      outboundMeta.cause = msg.cause ?? null;
      outboundMeta.causeText = msg.cause_txt ?? "";
      // Si Stasis n'a jamais démarré, le destinataire n'a pas réellement décroché.
      if (!outboundMeta.answered && outboundMeta.committed) {
        const outcome = classifyOutboundHangup(msg.cause, msg.cause_txt);
        outboundMeta.status = outcome.type;
        outboundMeta.at = Date.now();
        if (outboundMeta.prospectId) {
          state.prospectOutcomes.set(outboundMeta.prospectId, {
            type: outcome.type,
            message: outcome.message,
            dbStatus: outcome.dbStatus,
            at: Date.now(),
          });
        }
        if (outboundMeta.callbackJobId) {
          void postVoiceEvent(cfg, {
            event: "call_status",
            call_id: outboundMeta.callbackJobId,
            business_id: outboundMeta.businessId ?? undefined,
            call_purpose: outboundMeta.callPurpose ?? undefined,
            prospect_id: outboundMeta.prospectId ?? undefined,
            status: outcome.dbStatus,
            summary: outcome.message,
            cause: msg.cause_txt ?? undefined,
          }).catch(() => false);
        }
        info("Issue appel sortant", {
          to: outboundMeta.to,
          status: outcome.dbStatus,
          cause: msg.cause_txt ?? msg.cause ?? null,
        });
      }
      if (!outboundMeta.answered || !sessions.has(channelId)) {
        setTimeout(() => state.outboundChannels.delete(channelId), 30_000).unref?.();
      }
    }
  }
  for (const session of sessions.values()) {
    if (
      session.monitorChannelId === channelId ||
      session.pendingMonitorLegId === channelId
    ) {
      void cleanupMonitor(session);
      continue;
    }
    void session
      .onHumanUnavailable(channelId)
      .catch(() => warn("Nettoyage du transfert échoué"));
  }
});

ari.connect();

// Enregistrement OVH vérifié périodiquement via AMI.
const checkRegistration = async () => {
  state.ovhRegistered = await isOvhRegistered(cfg.ami);
};
void checkRegistration();
setInterval(() => void checkRegistration(), 30000);

let carrierSyncInFlight = null;
const syncCarrierRouting = async () => {
  if (carrierSyncInFlight) return carrierSyncInFlight;
  carrierSyncInFlight = (async () => {
    await checkRegistration();
    if (!state.ovhRegistered) {
      throw new Error("La ligne OVH n'est pas enregistrée : synchronisation du routage impossible");
    }

    // OVH doit rester un transport SIP neutre. Les renvois opérateur, le mode
    // absent et le DND peuvent court-circuiter Asterisk et envoyer directement
    // l'appel vers le répondeur OVH. Le contexte Asterisk applique les codes
    // officiels OVH (#002, #24#, #26#) depuis la ligne elle-même.
    const output = await amiCommand({
      ...cfg.ami,
      command:
        "channel originate Local/enforce@alloclient-carrier-sync application Wait 45",
      timeoutMs: 5000,
    });
    if (/failed|error|no such|not found/i.test(String(output ?? ""))) {
      throw new Error(`Asterisk a refusé la synchronisation OVH : ${output}`);
    }

    const at = new Date().toISOString();
    state.carrierRoutingSync = { status: "requested", at };
    info("Routage OVH remis sous contrôle AlloClient", { at });
    return {
      carrier: "ovh",
      routing_owner: "alloclient",
      carrier_forwarding: "disabled",
      carrier_voicemail: "disabled",
      requested_at: at,
    };
  })().finally(() => {
    carrierSyncInFlight = null;
  });
  return carrierSyncInFlight;
};

setTimeout(
  () =>
    void syncCarrierRouting().catch((err) =>
      warn("Synchro routage OVH au démarrage impossible", {
        message: err?.message || "erreur inconnue",
      }),
    ),
  3000,
);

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

// Vérifie Deepgram avant le premier heartbeat afin de ne plus afficher
// "hors ligne" simplement parce qu'aucun appel n'a encore eu lieu.
void checkDeepgram().then(() => heartbeat());

setInterval(() => void heartbeat(), cfg.heartbeatSeconds * 1000);
setInterval(() => void checkDeepgram(), 5 * 60 * 1000);

 
// La passerelle OVH reste active même lorsque l'application web est serverless.
// Elle déclenche les notifications par appel et le digest quotidien, sans
// disposer d'aucune liste d'adresses ou de donnée client dans le VPS.
let reportMailInFlight = false;
const pollCallReportMails = async () => {
  if (reportMailInFlight || !cfg.gatewaySecret || !cfg.alloClientUrl) return;
  reportMailInFlight = true;
  try {
    const response = await fetch(
      cfg.alloClientUrl.replace(/\\/$/, "") + "/api/public/telephony/report-mails",
      {
        method: "POST",
        headers: { Authorization: "Bearer " + cfg.gatewaySecret },
        signal: AbortSignal.timeout(45000),
      },
    );
    if (!response.ok) throw new Error("HTTP " + response.status);
    const result = await response.json();
    if (result.failed > 0) warn("Envois de CR reportés", { failed: result.failed });
  } catch (cause) {
    warn("Notification CR en attente", {
      message: cause instanceof Error ? cause.message : "non disponible",
    });
  } finally {
    reportMailInFlight = false;
  }
};
setTimeout(() => void pollCallReportMails(), 12000);
setInterval(() => void pollCallReportMails(), 60000);


// Réglage « Standard IA » : synchronisé toutes les 10 s vers le dialplan.
const syncAiReception = async () => {
  if (!ari.connected) return;
  const businessId = state.businessId ?? (await resolveBusinessId({ cfg, state }));
  if (!businessId) return;
  try {
    const config = await fetchTelephonyConfig(cfg, businessId);
    const enabled = config?.ai_enabled !== false;
    // Toujours réécrit : un redémarrage d'Asterisk efface les variables globales.
    await ari.setGlobalVar("AI_ENABLED", enabled ? "1" : "0");
    if (state.aiEnabled !== enabled) info("Standard IA", { enabled });
    state.aiEnabled = enabled;
  } catch (err) {
    warn("Synchro Standard IA impossible", { message: err?.message || "erreur inconnue" });
  }
};
setTimeout(() => void syncAiReception(), 250);
setInterval(() => void syncAiReception(), 10000);

// Appel sortant de test demandé depuis AlloClient : on compose le numéro du
// client via la ligne OVH, puis l'appel suit le parcours entrant classique
// (décroché, pont RTP, agent Deepgram).
//
// La ligne OVH peut refuser un format de numérotation : on essaie les formats
// successifs (national, 00…, +…) et on vérifie que le canal survit quelques
// secondes, sinon le « rappel » serait annoncé comme parti alors qu'Asterisk
// l'a raccroché immédiatement.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const originate = async ({
  to,
  phoneNumber,
  ovhNumber,
  callPurpose,
  businessId,
  prospectId,
  prospectContext,
  id,
  callbackJobId,
  isTestCall,
}) => {
  if (!ari.connected) throw new Error("Le service téléphonique est indisponible");
  if (state.activeCalls >= 1)
    throw new Error("Un appel est déjà en cours, réessayez dans un instant");
  if (!state.ovhRegistered) throw new Error("La ligne téléphonique n'est pas disponible");
  const number = normalizePhone(to ?? "");
  if (!/^\+\d{10,14}$/.test(number)) throw new Error("Numéro de téléphone invalide");
  const calledNumber = normalizePhone(phoneNumber ?? ovhNumber ?? "") || cfg.ovhSipUsername;
  const purpose = callPurpose || "standard";
  if (purpose === "cold_prospecting") {
    if (!prospectId) throw new Error("Prospect absent : appel cold annulé");

    let brief =
      prospectContext && typeof prospectContext === "object" ? prospectContext : null;

    // Compatibilité avec d'anciens jobs : on tente encore la route dédiée,
    // mais un cold call ne part plus jamais sans contexte réel.
    if (!brief) {
      try {
        brief = await fetchProspectContext(cfg, prospectId);
      } catch (err) {
        warn("Contexte prospect distant indisponible", {
          prospect_id: prospectId,
          message: err?.message || "erreur inconnue",
        });
      }
    }

    if (!isValidColdProspectContext(prospectId, brief)) {
      throw new Error("Contexte absent ou ID incohérent : appel cold annulé avant composition");
    }

    prospectBriefs.set(prospectId, brief);
    info("Contexte prospect prêt avant appel", {
      prospect_id: prospectId,
      company: brief.companyName,
      activity: brief.activity ?? null,
      has_pitch: Boolean(brief.phonePitch),
      has_arguments: Boolean(brief.argument1 || brief.argument2),
      facts_length: String(brief.facts ?? "").length,
    });
  }
  const appArgs = buildInboundAppArgs({
    calledNumber,
    callPurpose: purpose,
    businessId,
    prospectId,
    contactNumber: number,
    callbackJobId: isTestCall
      ? `test:${callbackJobId || id || "standard"}`
      : callbackJobId || id || null,
  });

  const attempts = [];
  for (const target of dialTargets(number)) {
    let channel;
    try {
      channel = await ari.originateCall(target, appArgs, calledNumber);
    } catch (err) {
      attempts.push({ target, outcome: "refusé par Asterisk", detail: err.message });
      continue;
    }
    const channelId = channel?.id;
    if (!channelId) {
      attempts.push({ target, outcome: "aucun canal créé" });
      continue;
    }
    state.outboundChannels.set(channelId, {
      channelId,
      to: number,
      target,
      prospectId: prospectId ?? null,
      callbackJobId: callbackJobId || id || null,
      businessId: businessId ?? null,
      callPurpose: purpose,
      answered: false,
      committed: false,
      destroyed: false,
      status: "dialing",
      at: Date.now(),
    });
    // Un rejet opérateur (format invalide, appel sortant non autorisé) détruit
    // généralement le canal rapidement. Tant qu'Asterisk ne remonte pas
    // explicitement Ring/Ringing, on reste en "composition" : early-media,
    // annonce opérateur ou mobile éteint ne doivent jamais être pris pour une sonnerie.
    let alive = true;
    for (let i = 0; i < 6 && alive; i += 1) {
      await sleep(500);
      if (state.hangupCauses.has(channelId)) {
        alive = false;
        break;
      }
      const liveChannel = await ari.getChannel(channelId);
      if (!liveChannel) {
        alive = false;
        break;
      }
      applyOutboundChannelState(channelId, liveChannel.state);
    }
    if (alive) {
      const meta = state.outboundChannels.get(channelId);
      if (meta) {
        meta.committed = true;
        meta.at = Date.now();
      }
      const liveStatus =
        meta?.status === "ringing"
          ? "sonnerie"
          : meta?.status === "answered"
            ? "repondu"
            : "composition";
      state.lastOriginate = { at: Date.now(), to: number, target, status: liveStatus };
      info("Appel sortant lancé", {
        to: number,
        target,
        callPurpose: callPurpose ?? null,
        status: liveStatus,
      });
      return { to: number, target };
    }
    attempts.push({
      target,
      outcome: "raccroché par l'opérateur",
      detail: state.hangupCauses.get(channelId) ?? null,
      cause: state.outboundChannels.get(channelId)?.cause ?? null,
    });
    state.outboundChannels.delete(channelId);
  }

  const lastAttempt = attempts.at(-1);
  const failure = classifyOutboundHangup(lastAttempt?.cause, lastAttempt?.detail);
  state.lastOriginate = {
    at: Date.now(),
    to: number,
    status: failure.dbStatus,
    attempts,
  };
  if (prospectId) {
    state.prospectOutcomes.set(prospectId, {
      type: failure.type,
      message: failure.message,
      dbStatus: failure.dbStatus,
      at: Date.now(),
    });
  }
  if (callbackJobId || id) {
    void postVoiceEvent(cfg, {
      event: "call_status",
      call_id: callbackJobId || id,
      business_id: businessId ?? undefined,
      call_purpose: purpose,
      prospect_id: prospectId ?? undefined,
      status: failure.dbStatus,
      summary: failure.message,
      cause: lastAttempt?.detail ?? undefined,
    }).catch(() => false);
  }
  warn("Appel sortant refusé par la ligne", { to: number, attempts, status: failure.dbStatus });
  const detail = attempts.map((a) => `${a.target} : ${a.detail ?? a.outcome}`).join(" ; ");
  throw new Error(`${failure.message} (${detail})`);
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

const prepareOperatorAudio = async ({ businessId }) => {
  if (!/^[0-9a-fA-F-]{36}$/.test(String(businessId ?? ""))) {
    throw new Error("Identifiant d'entreprise invalide");
  }
  const config = await fetchTelephonyConfig(cfg, businessId);
  const prepared = await prepareTelephonyMusicBed({
    cfg,
    kind: "hold",
    music: config.hold_music,
    defaultVolume: 0.35,
  });
  return {
    prepared,
    hold_music_type: config.hold_music?.type ?? "none",
  };
};

const ALLOCLIENT_SUPABASE_URL = "https://teqvopaxyjwejpimwhgj.supabase.co";

const operatorPassword = () =>
  createHash("sha256")
    .update(`${cfg.gatewaySecret}:operator-sip:v2:benyahya.otmane@gmail.com`)
    .digest("hex")
    .slice(0, 32);

const authenticateOperatorRequest = async (req) => {
  const authorization = req.headers.authorization;
  const publishableKey = req.headers["x-supabase-key"];
  if (
    typeof authorization !== "string" ||
    !authorization.startsWith("Bearer ") ||
    typeof publishableKey !== "string" ||
    !publishableKey
  ) {
    throw new Error("Session opérateur absente");
  }

  const response = await fetch(`${ALLOCLIENT_SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: authorization,
      apikey: publishableKey,
    },
    signal: AbortSignal.timeout(5000),
  });
  const user = await response.json().catch(() => null);
  if (!response.ok || !user?.id) throw new Error("Session opérateur invalide");

  const businessId = state.businessId ?? (await resolveBusinessId({ cfg, state }));
  if (!businessId) {
    throw new Error("La ligne AlloClient n'est rattachée à aucune entreprise");
  }
  if (String(user.id) !== String(businessId)) {
    throw new Error("Ce compte n'est pas rattaché à cette ligne AlloClient");
  }
  return user;
};

const getOperatorConfig = async (req) => {
  await authenticateOperatorRequest(req);
  return {
    line_number: cfg.ovhPhoneNumber,
    webrtc_ready: Boolean(ari.connected && state.ovhRegistered && cfg.webrtcWssUrl),
    webrtc_wss_url: cfg.webrtcWssUrl,
    username: "operator",
    password: operatorPassword(),
  };
};

const prepareOperatorAudioForUser = async (req) => {
  const user = await authenticateOperatorRequest(req);
  return prepareOperatorAudio({ businessId: user.id });
};

const monitorProspect = async (req, body = {}) => {
  await authenticateOperatorRequest(req);
  const prospectId = String(body.prospectId ?? "").trim();
  // Sans prospect : écoute de l'appel entrant en cours traité par l'IA standard.
  const liveInbound = !prospectId;
  if (!liveInbound && !/^[0-9a-fA-F-]{36}$/.test(prospectId)) {
    throw new Error("Prospect invalide");
  }

  const session = [...sessions.values()].find((candidate) =>
    liveInbound
      ? !candidate.finished && candidate.callPurpose !== "cold_prospecting"
      : !candidate.finished &&
        candidate.prospectId === prospectId &&
        candidate.callPurpose === "cold_prospecting",
  );
  if (liveInbound && !session) {
    return { monitoring: false, status: "waiting", message: "Aucun appel IA en cours." };
  }

  if (!session && !liveInbound) {
    const outcome = state.prospectOutcomes.get(prospectId);
    if (outcome && Date.now() - Number(outcome.at || 0) < 5 * 60 * 1000) {
      return {
        monitoring: false,
        status: monitorStatusFromOutcome(outcome.type),
        voicemail_message_left: Boolean(outcome.messageLeft),
        message:
          outcome.type === "voicemail"
            ? outcome.messageLeft
              ? "Messagerie détectée · message laissé par Olivia."
              : "Messagerie détectée."
            : outcome.message ||
              (outcome.type === "transferred"
                ? "Appel transféré."
                : outcome.type === "answered"
                  ? "Appel répondu et terminé."
                  : "Appel terminé."),
      };
    }
  }

  if (!session?.bridgeId || !session.channelId) {
    return {
      monitoring: false,
      status: "waiting",
      message: "Olivia compose le numéro. L’écoute démarrera uniquement après une vraie réponse.",
    };
  }

  const remoteChannel = await ari.getChannel(session.channelId);
  const remoteAnswered = remoteChannel?.state === "Up";
  if (!remoteAnswered) {
    return {
      monitoring: false,
      status: "dialing",
      message: "Le téléphone du prospect sonne…",
    };
  }

  if (session.monitorBridgeId) {
    const voicemail = Boolean(session.answeringMachineDetected);
    return {
      monitoring: true,
      status: voicemail
        ? "voicemail"
        : session.monitorChannelId
          ? "connected"
          : "ringing",
      voicemail_message_left: Boolean(session.voicemailMessageLeft),
      message: voicemail
        ? session.voicemailMessageLeft
          ? "Messagerie détectée · message laissé par Olivia."
          : "Messagerie détectée · Olivia laisse le message."
        : session.monitorChannelId
          ? "Écoute en direct connectée."
          : "Connexion de l’écoute en cours…",
    };
  }

  const monitorBridge = await ari.createBridge();
  session.monitorBridgeId = monitorBridge.id;
  try {
    const snoop = await ari.snoopChannel(
      session.channelId,
      `monitor-snoop,${monitorBridge.id},${prospectId}`,
    );
    session.monitorSnoopChannelId = snoop.id;
    await ari.addToBridge(monitorBridge.id, snoop.id);

    const monitorLeg = await ari.originateOperatorMonitor(
      `monitor,${monitorBridge.id},${prospectId},${session.channelId}`,
    );
    session.pendingMonitorLegId = monitorLeg.id;
    info("Écoute live demandée", {
      prospect_id: prospectId,
      call: session.channelId,
      monitor_bridge: monitorBridge.id,
    });
    return {
      monitoring: true,
      status: "ringing",
      message: "Connexion de l’écoute en direct…",
    };
  } catch (error) {
    await cleanupMonitor(session);
    throw error;
  }
};

startHealthServer({
  getDiagnostics: () => state.lastCallMetrics ?? null,
  port: cfg.healthPort,
  secret: cfg.gatewaySecret,
  onOriginate: originate,
  onPrepareOperatorAudio: prepareOperatorAudio,
  onPrepareOperatorAudioForUser: prepareOperatorAudioForUser,
  onGetOperatorConfig: getOperatorConfig,
  onMonitorProspect: monitorProspect,
  onSyncCarrierRouting: syncCarrierRouting,
  getStatus: () => ({
    status: ari.connected && state.ovhRegistered ? "ok" : "degraded",
    asterisk: ari.connected ? "connected" : "disconnected",
    ovhSip: state.ovhRegistered ? "registered" : "unregistered",
    deepgram: state.deepgramCheckedAt
      ? state.deepgramOk
        ? "reachable"
        : "unavailable"
      : "unknown",
    openrouter: cfg.voiceEngine === "openrouter" ? serviceStatus("openrouter") : "not_configured",
    alloclient: serviceStatus("alloclient"),
    voice_engine: cfg.voiceEngine,
    ok: true,
    uptime_seconds: Math.round((Date.now() - state.startedAt) / 1000),
    asterisk_ari: ari.connected,
    ovh_registered: state.ovhRegistered,
    ovh_number: cfg.ovhPhoneNumber,
    webrtc_ready: Boolean(ari.connected && state.ovhRegistered && cfg.webrtcWssUrl),
    webrtc_wss_url: cfg.webrtcWssUrl,
    deepgram_ok: state.deepgramOk,
    deepgram_checked_at: state.deepgramCheckedAt,
    active_calls: state.activeCalls,
    last_call: state.lastCall,
    last_originate: state.lastOriginate,
    carrier_routing_sync: state.carrierRoutingSync,
    build_commit: cfg.buildCommit,
    tts_speed: cfg.ttsSpeed ?? 1,
  }),
});

process.on("SIGTERM", () => process.exit(0));
info("Passerelle vocale AlloClient démarrée", {
  rtp_port: cfg.rtp.port,
  health_port: cfg.healthPort,
  build_commit: cfg.buildCommit,
  tts_speed: cfg.ttsSpeed ?? 1,
});
