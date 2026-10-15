import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { normalizePhone } from "./phone.js";
import { isValidColdProspectContext } from "./prospect-context.js";
import { isBusinessOpen } from "./hours.js";
import { executeVoiceTool } from "./tools.js";
import { createMulawTempoState, flushMulawTempo, tempoMulaw } from "./mulaw-speed.js";
import { promisify } from "node:util";

import { buildAgentSettings } from "./agent-settings.js";
import { amiCommand } from "./ami.js";
import { CallMetrics, persistMetrics } from "./call-metrics.js";
import {
  downloadToFile,
  fetchCustomerContext,
  fetchTelephonyConfig,
  fetchSalesContext,
  lookupBusiness,
  postVoiceEvent,
} from "./alloclient.js";
import { DeepgramAgentSession } from "./deepgram.js";
import { error as logError, info, warn } from "./logger.js";

const execFileAsync = promisify(execFile);
let musicBedCache = null;

export function startupMediaPolicy(callPurpose, config = {}, callbackJobId = null) {
  const commercial = ["public_prospecting", "cold_prospecting"].includes(callPurpose);
  const selfCallback =
    callPurpose === "standard" && String(callbackJobId ?? "").startsWith("test:");
  const isolatedOutbound = commercial || selfCallback;
  return {
    delaySeconds: isolatedOutbound
      ? 0
      : Math.max(0, Number(config.response_delay_seconds ?? 0) || 0),
    prepareGreetingMusic: !isolatedOutbound,
    allowBusinessRouting: !isolatedOutbound,
  };
}

function normalizeIntentText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9#@.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function mentionsDemo(value) {
  return /\b(demo|demonstration|rendez vous|rdv|creneau)\b/.test(normalizeIntentText(value));
}

function rejectsDemo(value) {
  const text = normalizeIntentText(value);
  if (!mentionsDemo(text)) return false;
  return /\b(non|pas|jamais|aucune|refuse|refus|veux pas|ne veux pas|n ai pas demande|j ai pas demande)\b/.test(text);
}

function explicitlyRequestsDemo(value) {
  const text = normalizeIntentText(value);
  if (!mentionsDemo(text) || rejectsDemo(text)) return false;
  return /\b(oui|veux|voudrais|souhaite|interesse|pourquoi pas|volontiers|d accord pour|ok pour|reserve|reserver|prendre)\b/.test(text);
}

function clearDemoAffirmative(value) {
  const text = normalizeIntentText(value).replace(/[.]+$/g, "").trim();
  return [
    "oui",
    "oui bien sur",
    "oui pourquoi pas",
    "pourquoi pas",
    "volontiers",
    "je veux bien",
    "oui ca m interesse",
    "ca m interesse",
    "d accord",
    "ok",
    "okay",
    "allez y",
  ].includes(text) || /^oui(?: tout a fait| bien sur| je veux bien| volontiers| avec plaisir)(?: je vous remercie| merci)?(?: s il vous plait)?$/.test(text);
}

export function confirmedDemoEmailFromConversation({
  userText = "",
  completedAssistantText = "",
} = {}) {
  // La synthèse vocale doit avoir lu UNE adresse exacte, puis demandé
  // explicitement confirmation. « OK, point » est une correction, pas un oui.
  const assistant = String(completedAssistantText);
  if (!/\b(?:bien ca|est ce bien|est ce correct|vous confirmez|adresse exacte)\b/i.test(
    normalizeIntentText(assistant),
  )) return null;
  const emails = assistant.match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi) ?? [];
  if (emails.length !== 1) return null;
  const reply = normalizeIntentText(userText).replace(/[.!?]+$/g, "").trim();
  if (!/^(oui|oui c est ca|oui c est bien ca|oui exactement|oui tout a fait|c est ca|exactement|tout a fait|je confirme|c est bien ca)$/.test(reply)) {
    return null;
  }
  return emails[0].toLowerCase();
}

export function isSelectedVerifiedDemoSlot({
  date,
  offeredSlots = [],
} = {}) {
  const raw = String(date ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(raw)) return false;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) return false;
  return Array.from(offeredSlots).includes(parsed.toISOString());
}

export function canAcceptDemoConsent({
  userText = "",
  completedAssistantText = "",
} = {}) {
  return (
    explicitlyRequestsDemo(userText) ||
    (mentionsDemo(completedAssistantText) && clearDemoAffirmative(userText))
  );
}

export function canInferDemoPreference({
  userText = "",
  completedAssistantText = "",
  hasConsent = false,
} = {}) {
  if (!hasConsent) return false;
  const cleanContent = String(userText).replace(/\s+/g, " ").trim();
  return (
    mentionsTimePreference(cleanContent) ||
    mentionsAvailabilityRequest(cleanContent) ||
    (/\b(quel jour|quel moment|matin|apres midi|heure|disponible)\b/.test(
      normalizeIntentText(completedAssistantText),
    ) &&
      /^(allez y|proposez moi|comme vous voulez|peu importe|je suis flexible|n importe quand|a votre convenance)$/.test(normalizeIntentText(cleanContent).replace(/[.]+$/g, "")))
  );
}

function mentionsAvailabilityRequest(value) {
  const text = normalizeIntentText(value);
  return /\b(disponibilite|disponibilites|creneau|creneaux|quand|quel jour|quelle heure)\b/.test(text);
}

function mentionsTimePreference(value) {
  const text = normalizeIntentText(value);
  return /\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|apres demain|matin|midi|apres midi|soir|[0-2]?[0-9]\s*h|[0-2]?[0-9]\s*heure)\b/.test(text);
}

function mentionsPublicWebsite(value) {
  const text = normalizeIntentText(value);
  return (
    /\ballo clian point fr\b/.test(text) ||
    /\ballo client point fr\b/.test(text) ||
    /\balloclient point fr\b/.test(text) ||
    /\bsite(?: web)?\b/.test(text)
  );
}

function explicitPublicExit(value) {
  const text = normalizeIntentText(value);
  return /\b(non merci|pas interesse|pas interessee|ne suis pas interesse|ne suis pas interessee|ca ne m interesse pas|cela ne m interesse pas|laissez tomber|au revoir|bonne journee|raccrochez|stop|ne me rappelez plus)\b/.test(text);
}

export function canEndPublicProspecting({ lastUserText = "", lastAssistantText = "", websiteMentioned = false } = {}) {
  if (explicitPublicExit(lastUserText)) return true;
  if (!websiteMentioned) return false;
  if (mentionsDemo(lastAssistantText)) return false;
  return true;
}

export function mulawWav(payload) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + payload.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(7, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24);
  header.writeUInt32LE(8000, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(payload.length, 40);
  return Buffer.concat([header, payload]);
}

export async function prepareTelephonyMusicBed({
  cfg,
  kind,
  music,
  defaultVolume,
}) {
  if (!music || music.type === "none" || !music.url) return false;
  const mediaKind = kind === "greeting" ? "greeting" : "hold";
  const directory = `${cfg.soundsDir}/${mediaKind}`;
  const source = `${cfg.soundsDir}/${mediaKind}-source`;
  const target = `${directory}/track.wav`;
  await mkdir(directory, { recursive: true });
  const volume = Math.max(0, Math.min(1, Number(music.volume ?? defaultVolume)));
  const cacheKey = JSON.stringify([music.url, volume, target]);
  if (musicBedCache?.key === cacheKey && Date.now() - musicBedCache.at < 3600000) return true;
  await downloadToFile(music.url, source);
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-i",
      source,
      "-ac",
      "1",
      "-ar",
      "8000",
      "-af",
      `volume=${volume}`,
      "-f",
      "wav",
      target,
    ],
    { timeout: 30000 },
  );
  await amiCommand({ ...cfg.ami, command: "moh reload" }).catch((err) =>
    warn("Rechargement MusicOnHold impossible", { kind: mediaKind, message: err.message }),
  );
  musicBedCache = { key: cacheKey, at: Date.now() };
  return true;
}

// Configuration de secours si AlloClient est injoignable ou si le numéro OVH
// n'est pas rattaché à une entreprise : l'appel est tout de même décroché.
const FALLBACK_CONFIG = {
  greeting_message: "Bonjour, je suis Léa, votre conseillère. Comment puis-je vous aider ?",
  voice_gender: "femme",
  greeting_music: { type: "none", url: null, volume: 0.18 },
  hold_message: "Un instant, je consulte votre dossier.",
  hold_mix_mode: "message_over_music",
  hold_message_repeat_seconds: 0,
  hold_music: { type: "none", url: null, volume: 0.35, loop: true },
  after_hours_music: { type: "none", url: null, volume: 0.18 },
  transfer_number: null,
  answer_mode: "always",
  overflow_seconds: 20,
  fallback_number: null,
  response_delay_seconds: 0,
  voicemail_enabled: true,
  voicemail_max_seconds: 120,
  voicemail_message: "Laissez votre message après le signal sonore.",
};

export function detectProspectVoicemailText(value) {
  const text = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!text) return false;

  const strongPatterns = [
    /messagerie(?: vocale)?/,
    /boite vocale/,
    /laissez (?:votre|un) message/,
    /laisser (?:votre|un) message/,
    /apres (?:le )?(?:bip|signal sonore)/,
    /au signal sonore/,
    /votre correspondant(?:e)? (?:n'est pas|est) (?:disponible|joignable)/,
    /n'est pas joignable pour le moment/,
    /n'est pas disponible pour le moment/,
    /merci de laisser (?:votre|un) message/,
    /pour laisser un message/,
    /vous etes bien sur (?:la )?messagerie/,
    /message apres le signal/,
    /a la fin de (?:votre|ce) message/,
    /si vous souhaitez (?:le )?modifier/,
    /modifier (?:votre|le) message/,
    /tapez (?:le )?(?:diese|etoile)/,
    /appuyez sur (?:la touche )?(?:diese|etoile)/,
    /pour (?:modifier|reecouter|valider|envoyer) (?:votre|le) message/,
    /pour terminer (?:votre|le) message/,
    /raccrochez (?:pour )?(?:valider|envoyer|terminer)?/,
    /tapez [0-9]/,
  ];
  return strongPatterns.some((pattern) => pattern.test(text));
}

export function buildProspectVoicemailMessage(prospect = {}) {
  const company = String(prospect?.companyName ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  const activity = String(prospect?.activity ?? "").toLowerCase();
  const alreadyLeftMessage = /messagerie|message laisse|répondeur|repondeur/i.test(
    String(prospect?.lastAction ?? ""),
  );

  let benefit =
    "Il peut être configuré pour répondre aux demandes courantes de vos clients à partir des informations de votre entreprise et automatiser certaines actions.";
  if (
    prospect?.eShop === true ||
    /meuble|mobilier|decoration|décoration|boutique|commerce|vente|e-commerce/.test(activity)
  ) {
    benefit =
      "Pour une activité comme la vôtre, il peut être configuré pour répondre aux questions sur les produits, les horaires, les livraisons ou les commandes selon les données que vous connectez.";
  } else if (/service|artisan|cabinet|agence|garage|immobilier|restaurant|hotel|hôtel/.test(activity)) {
    benefit =
      "Pour une activité comme la vôtre, il peut être configuré pour qualifier les demandes, donner les informations utiles et organiser des rappels ou rendez-vous.";
  }

  if (alreadyLeftMessage) {
    return (
      "Bonjour, Olivia d'Allô Client. Je vous avais déjà laissé un message au sujet de votre accueil téléphonique. " +
      benefit +
      " Si le sujet vous intéresse, vous pouvez découvrir et tester la solution sur Allô Client point fr. Bonne journée."
    );
  }

  return (
    `Bonjour, Olivia d'Allô Client. Je vous appelais au sujet de l'accueil téléphonique${company ? ` de ${company}` : " de votre entreprise"}. ` +
    "Allô Client est un standard téléphonique avec intelligence artificielle. " +
    benefit +
    " Si le sujet vous intéresse, vous pouvez découvrir et tester la solution sur Allô Client point fr. Bonne journée."
  );
}

/**
 * Orchestration d'un appel entrant :
 * numéro OVH composé -> entreprise AlloClient -> sa configuration -> délai de
 * sonnerie -> décroché -> pont RTP -> Deepgram Voice Agent (accueil,
 * conversation, interruption naturelle) -> transfert humain ou fin d'appel.
 */
export class CallSession {
  constructor({ ari, cfg, rtp, channel, calledNumber, callPurpose, businessId, prospectId, prospectContext, contactNumber, callbackJobId, state }) {
    this.ari = ari;
    this.cfg = cfg;
    this.rtp = rtp;
    this.state = state;
    this.channelId = channel.id;
    this.caller = channel.caller?.number ?? "inconnu";
    this.calledNumber = calledNumber;
    this.callPurpose = callPurpose ?? "standard";
    this.businessId = businessId ?? null;
    this.prospectId = prospectId ?? null;
    this.prospectContext = prospectContext ?? null;
    this.contactNumber = contactNumber ?? null;
    this.callbackJobId = callbackJobId ?? null;
    this.config = FALLBACK_CONFIG;
    this.bridgeId = null;
    this.agentChannelId = null;
    this.dg = null;
    this.startedAt = Date.now();
    this.turns = 0;
    this.finished = false;
    this.pendingHangup = false;
    this.pendingHangupReason = "fin_normale";
    this.answeringMachineDetected = false;
    this.voicemailMessageLeft = false;
    this.prospectVoicemailInjectedAt = null;
    this.prospectVoicemailDelayTimer = null;
    this.prospectVoicemailReady = false;
    this.prospectVoicemailMessage = "";
    this.agentSpeaking = false;
    // Le premier accueil doit être entendu entièrement avant d'ouvrir le barge-in.
    // Cela évite qu'un bruit ou un "oui" très précoce coupe Olivia après "Bonjour".
    this.greetingPlaybackActive = true;
    this.greetingGuardTimer = null;
    this.greetingKickTimer = null;
    this.firstAgentAudioSeen = false;
    this.transferPlaybackId = null;
    this.holdingTransfer = false;
    this.pendingTransferLegId = null;
    this.pendingHumanLegId = null;
    this.humanChannelId = null;
    this.greetingMohActive = false;
    this.holdMessageTimer = null;
    this.metrics = new CallMetrics(this.channelId);
    this.events = Promise.resolve();
    this.reserved = false;
    this.hangupTimer = null;
    this.maxDurationTimer = null;
    this.responseWatchdogTimer = null;
    this.voicemailPending = false;
    this.voicemailRecording = false;
    this.voicemailChunks = [];
    this.voicemailStartedAt = null;
    this.voicemailTimer = null;
    this.customerMessages = [];
    this.toolHistory = [];
    this.serviceOutcome = {
      transferred: false,
      callbackCreated: false,
      appointmentCreated: false,
      toolFailures: 0,
      answeringMachine: false,
      voicemailMessageLeft: false,
    };
    this.coldPlaybackSpeed = this.callPurpose === "cold_prospecting" ? 1.2 : 1;
    this.coldTempoState =
      this.coldPlaybackSpeed > 1 ? createMulawTempoState(this.coldPlaybackSpeed) : null;
    this.lastAssistantText = "";
    this.lastCompletedAssistantText = "";
    this.currentAssistantTurnText = "";
    this.assistantTurnInterrupted = false;
    this.lastUserText = "";
    this.salesDemoConsent = false;
    this.salesDemoPreferenceKnown = false;
    this.salesDemoConfirmedEmail = null;
    this.salesDemoOfferedSlots = new Set();
    this.salesDemoBooked = false;
    this.publicWebsiteMentioned = false;
  }

  postEvent(payload) {
    const result = this.events
      .then(() =>
        postVoiceEvent(this.cfg, {
          ...payload,
          call_purpose: this.callPurpose,
          prospect_id: this.prospectId ?? undefined,
          callback_job_id: this.callbackJobId ?? undefined,
        }),
      )
      .catch(() => false);
    this.events = result.then(() => undefined);
    return result;
  }

  async start() {
    const callId = this.channelId;
    this.state.activeCalls += 1;
    this.reserved = true;
    try {
      // Dernier garde-fou : un appel froid ne démarre jamais sans fiche correspondant
      // exactement à l'identifiant CRM transmis lors de sa préparation.
      if (this.callPurpose === "cold_prospecting" &&
          !isValidColdProspectContext(this.prospectId, this.prospectContext)) {
        warn("Appel prospect bloqué : contexte absent ou incohérent", {
          call: callId,
          prospect_id: this.prospectId,
        });
        await this.end("contexte_prospect_invalide");
        return;
      }
      // 1. Identification de l'entreprise selon le numéro OVH composé.
      const commercial = ["public_prospecting", "cold_prospecting"].includes(this.callPurpose);
      if (!commercial && !this.businessId)
        this.businessId = await lookupBusiness(this.cfg, this.calledNumber).catch(() => null);
      this.metrics.mark("lookup_done");
      if (this.businessId) {
        this.state.businessId = this.businessId;
        try {
          this.config = await fetchTelephonyConfig(this.cfg, this.businessId);
          if (this.callPurpose === "standard") {
            const configuredRate = Math.max(
              1,
              Math.min(1.3, Number(this.config.speech_rate) || 1.15),
            );
            this.coldPlaybackSpeed = configuredRate;
            this.coldTempoState =
              configuredRate > 1 ? createMulawTempoState(configuredRate) : null;
          }
        } catch (err) {
          warn("Configuration AlloClient indisponible", {
            message: err.message,
          });
          if (!commercial) {
            await this.postEvent({
              event: "call_started",
              call_id: callId,
              business_id: this.businessId ?? undefined,
              from: this.caller,
              to: this.calledNumber,
              direction: this.callbackJobId ? "outbound" : "inbound",
            });
            await this.end("controle_quota_indisponible");
            return;
          }
          warn("Appel commercial : utilisation de la configuration de secours");
        }
      } else {
        warn("Numéro OVH inconnu d'AlloClient", {
          to: this.calledNumber,
        });
        if (!commercial) {
          await this.postEvent({
            event: "call_started",
            call_id: callId,
            from: this.caller,
            to: this.calledNumber,
            direction: this.callbackJobId ? "outbound" : "inbound",
          });
          await this.end("entreprise_inconnue");
          return;
        }
        warn("Appel commercial : utilisation de la configuration de secours");
      }

      this.metrics.mark("config_done");
      // La source de vérité des prix et du projet est AlloClient, pas le Docker OVH.
      // Absence d'API => aucun prix annoncé, jamais de catalogue de secours figé.
      if (commercial) {
        try {
          this.config = { ...this.config, sales_context: await fetchSalesContext(this.cfg) };
        } catch (error) {
          this.config = { ...this.config, sales_context: null };
          warn("Contexte commercial indisponible (tarifs interdits)", {
            message: error?.message ?? "indisponible",
          });
        }
      }
      if (this.callPurpose === "cold_prospecting" && this.prospectContext) {
        this.config = { ...this.config, prospect_context: this.prospectContext };
      }
      if (!commercial && this.businessId) {
        const callerPhone = normalizePhone(this.contactNumber || this.caller);
        if (callerPhone) {
          try {
            const customerContext = await fetchCustomerContext(
              this.cfg,
              this.businessId,
              callerPhone,
            );
            if (customerContext) {
              this.config = { ...this.config, customer_context: customerContext };
              info("Historique client chargé", {
                call: callId,
                business_id: this.businessId,
                recent_calls: customerContext.recentCalls?.length ?? 0,
                callbacks: customerContext.recentCallbacks?.length ?? 0,
                appointments: customerContext.recentAppointments?.length ?? 0,
              });
            }
          } catch (err) {
            warn("Historique client indisponible", { call: callId, message: err.message });
          }
        }
      }

      if (!commercial && this.config.billing?.active === false) {
        info("Appel refusé : abonnement inactif", {
          call: callId,
          business_id: this.businessId,
        });
        await this.postEvent({
          event: "call_started",
          call_id: callId,
          business_id: this.businessId ?? undefined,
          from: this.caller,
          to: this.calledNumber,
          direction: this.callbackJobId ? "outbound" : "inbound",
        });
        await this.end("abonnement_inactif");
        return;
      }

      const isStandardTestCall =
        this.callPurpose === "standard" &&
        String(this.callbackJobId ?? "").startsWith("test:");
      const outboundCustomerCall =
        !commercial && Boolean(this.callbackJobId) && !isStandardTestCall;
      const outboundMobileCustomerCall =
        outboundCustomerCall &&
        /^\+33[67]\d{8}$/.test(normalizePhone(this.contactNumber ?? ""));
      if (outboundMobileCustomerCall && this.config.billing?.blocked === true) {
        info("Appel mobile sortant refusé : crédit épuisé", {
          call: callId,
          business_id: this.businessId,
          used_minutes: this.config.billing.used_minutes,
          available_minutes: this.config.billing.available_minutes,
        });
        await this.postEvent({
          event: "call_started",
          call_id: callId,
          business_id: this.businessId ?? undefined,
          from: this.caller,
          to: this.contactNumber || this.calledNumber,
          direction: "outbound",
        });
        await this.end("plafond_mobile_atteint");
        return;
      }

      const startupPolicy = startupMediaPolicy(
        this.callPurpose,
        this.config,
        this.callbackJobId,
      );
      this.openNow = startupPolicy.allowBusinessRouting
        ? isBusinessOpen(this.config.agent_settings?.hours)
        : true;
      if (startupPolicy.allowBusinessRouting && this.openNow === false) {
        this.config = {
          ...this.config,
          greeting_message:
            this.config.agent_settings?.afterHoursMessage ||
            this.config.after_hours_message ||
            this.config.greeting_message,
          greeting_music:
            this.config.after_hours_music?.type !== "none"
              ? this.config.after_hours_music
              : { type: "none", url: null, volume: 0.18 },
        };
      }
      void this.postEvent({
        event: "call_started",
        call_id: callId,
        business_id: this.businessId ?? undefined,
        from: this.caller,
        to: this.calledNumber,
        direction: this.callbackJobId ? "outbound" : "inbound",
      });

      // 2. Les réglages d'accueil (délai, musique, overflow) appartiennent
      // au standard entrant. Un appel commercial doit parler dès que la ligne
      // est connectée, sans hériter d'un accueil vide ou d'un délai client.
      const greetingMusicPromise = startupPolicy.prepareGreetingMusic
        ? this.prepareGreetingMusic().catch((err) => {
            warn("Fond musical d'accueil indisponible", { message: err.message });
            return false;
          })
        : Promise.resolve(false);
      const delay = startupPolicy.delaySeconds;
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay * 1000));
      const greetingMusicReady = await greetingMusicPromise;

      // 3. Le média d'attente de transfert est préparé uniquement au moment
      //    du transfert pour ne jamais retarder l'accueil normal.
      if (this.finished) return;
      this.rtp.reset();
      this.rtp.pauseOutput();
      this.rtp.onAgentPacket = () => this.metrics.mark("first_audio_sent");

      const outsideHuman =
        startupPolicy.allowBusinessRouting &&
        this.openNow === false &&
        this.config.agent_settings?.afterHoursMode === "transfert";
      const directHuman =
        startupPolicy.allowBusinessRouting &&
        (outsideHuman || (this.config.answer_mode === "off_hours" && this.openNow === true));
      const overflow =
        startupPolicy.allowBusinessRouting && this.config.answer_mode === "overflow";

      // Prépare Deepgram en parallèle du pont Asterisk/RTP. L'accueil peut ainsi
      // commencer à être synthétisé et mis en file avant que le pont soit prêt,
      // ce qui réduit le silence après le décroché, notamment en prospection.
      let agentSettings = null;
      let deepgramReadyPromise = null;
      const startDeepgram = () => {
        if (deepgramReadyPromise) return deepgramReadyPromise;
        agentSettings = buildAgentSettings(this.config, this.callPurpose, this.cfg);
        this.dg = new DeepgramAgentSession({
          apiKey: this.cfg.deepgramApiKey,
          settings: agentSettings,
        });
        this.wireDeepgram(callId);
        if (this.openNow === false && this.config.agent_settings?.afterHoursMode === "message") {
          if (this.config.voicemail_enabled !== false) this.voicemailPending = true;
          else this.pendingHangup = true;
        }
        this.rtp.onAudio = (pcm) => {
          if (this.holdingTransfer) return;
          if (this.voicemailRecording) {
            this.voicemailChunks.push(Buffer.from(pcm));
            return;
          }
          // Pendant l'accueil automatique, on n'envoie pas encore le micro à
          // Deepgram. Sinon UserStartedSpeaking peut interrompre côté serveur
          // avant même que toute la phrase d'accueil ait été synthétisée.
          if (!this.greetingPlaybackActive) this.dg?.sendAudio(pcm);
        };
        deepgramReadyPromise = this.dg.connect();
        // Le rejet reste propagé au await ci-dessous, mais ce handler évite
        // un unhandled rejection pendant que le pont Asterisk se construit.
        deepgramReadyPromise.catch(() => {});
        return deepgramReadyPromise;
      };

      if (!directHuman && !overflow) startDeepgram();

      // 4. Pont audio : canal appelant + canal RTP externe vers Deepgram.
      const bridge = await this.ari.createBridge();
      this.bridgeId = bridge.id;
      await this.ari.addToBridge(this.bridgeId, callId);
      const agentChannel = await this.ari.externalMedia(
        `${this.cfg.rtp.host}:${this.cfg.rtp.port}`,
      );
      this.agentChannelId = agentChannel.id;
      const address = await this.ari.request(
        "GET",
        `/channels/${this.agentChannelId}/variable?variable=UNICASTRTP_LOCAL_ADDRESS`,
      );
      const port = await this.ari.request(
        "GET",
        `/channels/${this.agentChannelId}/variable?variable=UNICASTRTP_LOCAL_PORT`,
      );
      this.rtp.setRemote(address.value, port.value);
      await this.ari.addToBridge(this.bridgeId, this.agentChannelId);
      this.metrics.mark("bridge_ready");
      if (directHuman || overflow) {
        const number = normalizePhone(
          (outsideHuman ? this.config.agent_settings.afterHoursNumber : null) ||
            this.config.fallback_number ||
            this.config.transfer_number ||
            this.config.agent_settings?.transfers?.[0]?.number ||
            "",
        );
        if (!number) throw new Error("Mode de réponse nécessitant un numéro humain configuré");
        const wait = directHuman
          ? 30
          : Math.max(1, Math.min(120, Number(this.config.overflow_seconds) || 20));
        let leg;
        const answered = new Promise((resolve) => {
          this.humanReady = (value = true) => resolve(value);
          this.humanTimer = setTimeout(() => resolve(false), wait * 1000);
        });
        try {
          leg = await this.ari.originateTransfer(number, `transfer,${this.bridgeId}`);
        } catch {
          this.humanReady = null;
          clearTimeout(this.humanTimer);
        }
        this.pendingHumanLegId = leg?.id;
        const connected = leg ? await answered : false;
        this.pendingHumanLegId = null;
        clearTimeout(this.humanTimer);
        this.humanReady = null;
        if (connected || this.finished) return;
        if (leg?.id) await this.ari.hangup(leg.id);
        if (directHuman) {
          await this.end("conseiller_indisponible");
          return;
        }
      }

      // 5. Session Deepgram Voice Agent : pour le flux IA direct, la
      //    connexion a déjà démarré en parallèle de la préparation du pont.
      //    Pour un overflow qui n'a pas trouvé d'humain, on la démarre ici.
      if (!deepgramReadyPromise) startDeepgram();
      await deepgramReadyPromise;
      if (this.finished) {
        this.dg.close();
        return;
      }
      this.metrics.mark("deepgram_ready");
      this.state.deepgramOk = true;
      this.cfg.onServiceStatus?.("deepgram", true);
      await this.ari.answer(callId);
      this.metrics.mark("answered");
      if (greetingMusicReady) {
        try {
          await this.ari.startMoh(this.bridgeId, "alloclient-greeting");
          this.greetingMohActive = true;
        } catch (err) {
          warn("Lecture du fond musical d'accueil impossible", { message: err.message });
        }
      }
      this.rtp.resumeOutput();

      // Secours anti-silence : Deepgram doit normalement prononcer agent.greeting
      // automatiquement. Si la session est prête mais qu'aucun paquet vocal
      // n'arrive après le décroché, on injecte explicitement le même accueil.
      // Cela évite un appel connecté mais totalement silencieux.
      clearTimeout(this.greetingKickTimer);
      const configuredGreeting = String(agentSettings.agent?.greeting ?? "").trim();
      if (configuredGreeting) {
        this.greetingKickTimer = setTimeout(() => {
          if (this.finished || this.firstAgentAudioSeen) return;
          warn("Accueil Deepgram silencieux, injection de secours", { call: callId });
          void this.dg?.injectAgentMessage(configuredGreeting);
        }, 2500);
        this.greetingKickTimer.unref?.();
      }

      // Filet de sécurité : si AgentAudioDone n'arrive jamais, ne bloque pas
      // l'écoute du client indéfiniment.
      this.greetingGuardTimer = setTimeout(() => {
        if (this.greetingPlaybackActive) {
          warn("Fin de protection accueil par timeout", { call: callId });
          this.greetingPlaybackActive = false;
          this.agentSpeaking = false;
          // Important : le timeout clôt aussi réellement le média d'accueil.
          // Sans cela, MusicOnHold pouvait continuer pendant toute la conversation.
          void this.stopGreetingMusic();
        }
      }, 12000);
      this.greetingGuardTimer.unref?.();
      this.state.deepgramOk = true;
      info("Appel en cours", {
        call: callId,
        from: this.caller,
        to: this.calledNumber,
        call_purpose: this.callPurpose,
        playback_speed: this.coldPlaybackSpeed,
        prospect_company: this.prospectContext?.companyName ?? null,
      });
      // Filet de sécurité : quelle que soit la cause (messagerie vocale
      // décrochée quasi instantanément, ligne occupée, bug de pont audio),
      // un appel ne doit jamais monopoliser la ligne unique au-delà d'une
      // durée raisonnable. Sans ce filet, un appel resté "actif" bloque
      // indéfiniment tous les rappels suivants (file d'attente).
      const quotaSeconds = outboundMobileCustomerCall
        ? Number(this.config.billing?.max_call_seconds)
        : Number.NaN;
      const maxCallSeconds =
        Number.isFinite(quotaSeconds) && quotaSeconds > 0
          ? Math.max(1, Math.min(6 * 60, Math.floor(quotaSeconds)))
          : 6 * 60;
      const MAX_CALL_DURATION_MS = maxCallSeconds * 1000;
      this.maxDurationTimer = setTimeout(() => {
        warn("Durée maximale d'appel atteinte, fin forcée", {
          call: callId,
          max_seconds: maxCallSeconds,
        });
        void this.end(
          outboundMobileCustomerCall && maxCallSeconds < 6 * 60
            ? "plafond_mobile_atteint"
            : "duree_maximale_atteinte",
        );
      }, MAX_CALL_DURATION_MS);
      this.maxDurationTimer.unref?.();
    } catch (err) {
      logError("Échec de l'appel", { call: callId, message: err.message });
      this.state.deepgramOk = false;
      this.cfg.onServiceStatus?.("deepgram", false);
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
    const outputEncoding =
      buildAgentSettings(this.config, this.callPurpose, this.cfg).audio.output.encoding;
    if (outputEncoding !== "mulaw") {
      throw new Error(`Encodage Deepgram inattendu: ${outputEncoding}`);
    }
    // Deepgram fournit directement le G.711 mu-law 8 kHz. On transmet
    // l'audio tel quel : aucun resampling local, donc aucune hausse artificielle
    // de pitch ni voix "petite fille".
    const clearResponseWatchdog = () => {
      clearTimeout(this.responseWatchdogTimer);
      this.responseWatchdogTimer = null;
    };
    const armResponseWatchdog = () => {
      clearResponseWatchdog();
      this.responseWatchdogTimer = setTimeout(() => {
        if (this.finished || this.transferred) return;
        warn("Réponse vocale tardive, relance de continuité", { call: callId });
        this.dg?.injectAgentMessage(
          "Excusez-moi pour ce petit silence, je suis toujours avec vous. Vous pouvez continuer.",
        );
      }, this.callPurpose === "cold_prospecting" ? 7000 : 12000);
      this.responseWatchdogTimer.unref?.();
    };
    this.dg.on("audio", (audio) => {
      if (this.finished) return;
      if (this.answeringMachineDetected && !this.prospectVoicemailInjectedAt) {
        this.rtp.clearAudio();
        return;
      }
      this.firstAgentAudioSeen = true;
      clearTimeout(this.greetingKickTimer);
      this.greetingKickTimer = null;
      this.metrics.mark("first_audio_received");
      clearResponseWatchdog();
      if (audio.length) {
        this.agentSpeaking = true;
        const playback =
          this.coldTempoState
            ? tempoMulaw(audio, this.coldPlaybackSpeed, this.coldTempoState)
            : audio;
        if (playback.length) this.rtp.pushAudio(playback);
      }
    });
    this.dg.on("latency", (report) => this.metrics.latency(report));
    this.dg.on("thinking", () => this.metrics.mark("first_thinking"));
    this.dg.on("agentStartedSpeaking", () => {
      this.agentSpeaking = true;
    });
    this.dg.on("speechStarted", () => {
      // Avant l'injection du vrai message répondeur, toute nouvelle phrase de
      // la messagerie doit couper une éventuelle réponse parasite du modèle.
      // Une fois notre message injecté, l'annonce résiduelle ne doit plus le couper.
      if (this.answeringMachineDetected) {
        if (!this.prospectVoicemailInjectedAt) {
          this.rtp.clearAudio();
          this.agentSpeaking = false;
        }
        return;
      }
      // L'accueil initial reste protégé. Ensuite, UserStartedSpeaking doit
      // toujours vider l'audio local déjà mis en file, même si notre drapeau
      // agentSpeaking a pris quelques millisecondes de retard.
      if (this.greetingPlaybackActive) return;
      if (this.currentAssistantTurnText) this.assistantTurnInterrupted = true;
      if (this.agentSpeaking) this.metrics.interruptions += 1;
      this.rtp.clearAudio();
      if (this.coldTempoState)
        this.coldTempoState = createMulawTempoState(this.coldPlaybackSpeed);
      this.agentSpeaking = false;
      this.pendingHangup = false;
      clearTimeout(this.hangupTimer);
    });
    this.dg.on("text", (role, content) => {
      this.turns += 1;
      if (role === "user") armResponseWatchdog();
      else clearResponseWatchdog();
      info("Conversation", { call: callId, role, content });
      if (role === "user") {
        const cleanContent = String(content).replace(/\s+/g, " ").trim().slice(0, 500);
        this.lastUserText = cleanContent;
        this.customerMessages.push(cleanContent);
        if (this.customerMessages.length > 8) this.customerMessages.shift();

        if (["cold_prospecting", "public_prospecting"].includes(this.callPurpose)) {
          if (rejectsDemo(cleanContent)) {
            this.salesDemoConsent = false;
            this.salesDemoPreferenceKnown = false;
            this.salesDemoConfirmedEmail = null;
            this.salesDemoOfferedSlots.clear();
          } else if (
            canAcceptDemoConsent({
              userText: cleanContent,
              completedAssistantText: this.lastCompletedAssistantText,
            })
          ) {
            this.salesDemoConsent = true;
          }

          if (
            canInferDemoPreference({
              userText: cleanContent,
              completedAssistantText: this.lastCompletedAssistantText,
              hasConsent: this.salesDemoConsent,
            })
          ) {
            this.salesDemoPreferenceKnown = true;
          }

          // Pas d'e-mail « confirmé » sur un acquiescement vague ou une
          // correction partielle : la personne doit confirmer l'adresse
          // exacte relue à voix haute.
          const confirmed = confirmedDemoEmailFromConversation({
            userText: cleanContent,
            completedAssistantText: this.lastCompletedAssistantText,
          });
          if (confirmed) this.salesDemoConfirmedEmail = confirmed;
          else if (
            this.salesDemoConfirmedEmail &&
            /\b(?:correction|corriger|plutot|en fait|non c est|arobase|gmail|point com)\b/i.test(
              normalizeIntentText(cleanContent),
            )
          ) this.salesDemoConfirmedEmail = null;
        }

        if (this.callPurpose === "cold_prospecting") {
          const voicemailCue = detectProspectVoicemailText(cleanContent);
          if (!this.answeringMachineDetected && voicemailCue) {
            clearResponseWatchdog();
            this.answeringMachineDetected = true;
            this.serviceOutcome.answeringMachine = true;
            this.pendingHangup = false;
            this.pendingHangupReason = "repondeur_prospect";
            this.prospectVoicemailMessage = buildProspectVoicemailMessage(
              this.prospectContext || this.config.prospect_context || {},
            );
            this.rtp.pauseOutput?.();
            this.rtp.clearAudio();
            this.state.prospectOutcomes?.set?.(this.prospectId, {
              type: "voicemail",
              messageLeft: false,
              at: Date.now(),
            });
            info("Messagerie prospect détectée", {
              call: callId,
              prospect_id: this.prospectId,
            });
          }

          if (this.answeringMachineDetected && !this.prospectVoicemailInjectedAt) {
            // Les annonces de répondeur arrivent souvent en plusieurs segments
            // STT. Chaque nouveau segment repousse le départ du message afin
            // qu'Olivia parle après « au revoir » / le bip, jamais par-dessus.
            this.rtp.pauseOutput?.();
            this.rtp.clearAudio();
            this.prospectVoicemailReady = false;
            clearTimeout(this.prospectVoicemailDelayTimer);
            this.prospectVoicemailDelayTimer = setTimeout(() => {
              if (this.finished || this.prospectVoicemailInjectedAt) return;
              this.prospectVoicemailReady = true;
              this.rtp.clearAudio();
              this.rtp.resumeOutput?.();
              this.prospectVoicemailInjectedAt = Date.now();
              this.pendingHangup = true;
              void this.dg?.injectAgentMessage(this.prospectVoicemailMessage);
              clearTimeout(this.hangupTimer);
              this.hangupTimer = setTimeout(
                () => void this.end("repondeur_prospect"),
                32000,
              );
              this.hangupTimer.unref?.();
            }, 2200);
            this.prospectVoicemailDelayTimer.unref?.();
          }
        }
      } else {
        // Une fois une messagerie détectée, Gemini peut encore produire une
        // phrase conversationnelle calculée juste avant notre bascule.
        // On la jette entièrement : ni audio, ni historique. Seul le message
        // répondeur injecté après la fin de l'annonce doit être conservé.
        if (this.answeringMachineDetected && !this.prospectVoicemailInjectedAt) {
          clearResponseWatchdog();
          this.rtp.clearAudio();
          return;
        }
        this.lastAssistantText = String(content).replace(/\s+/g, " ").trim().slice(0, 1000);
        this.currentAssistantTurnText = [this.currentAssistantTurnText, this.lastAssistantText]
          .filter(Boolean)
          .join(" ")
          .slice(0, 2000);
        if (
          this.callPurpose === "public_prospecting" &&
          mentionsPublicWebsite(this.lastAssistantText)
        ) {
          this.publicWebsiteMentioned = true;
        }
      }
      void this.postEvent({
        event: "message",
        call_id: callId,
        business_id: this.businessId ?? undefined,
        role: role === "user" ? "caller" : "assistant",
        content,
      });
    });
    this.dg.on("audioDone", () => {
      clearResponseWatchdog();
      if (this.coldTempoState) {
        const tail = flushMulawTempo(this.coldTempoState);
        if (tail.length) this.rtp.pushAudio(tail);
      }
      this.rtp.flushAudio?.();
      const finishingGreeting = this.greetingPlaybackActive;
      void Promise.resolve(this.rtp.waitForDrain?.()).then(() => {
        this.agentSpeaking = false;
        if (this.currentAssistantTurnText) {
          if (!this.assistantTurnInterrupted) {
            this.lastCompletedAssistantText = this.currentAssistantTurnText;
          }
          this.currentAssistantTurnText = "";
          this.assistantTurnInterrupted = false;
        }
        if (finishingGreeting && this.greetingPlaybackActive) {
          clearTimeout(this.greetingGuardTimer);
          this.greetingGuardTimer = null;
          this.greetingPlaybackActive = false;
          void this.stopGreetingMusic();
        }
        if (this.pendingHangup && !this.finished) {
          if (this.answeringMachineDetected) {
            // Ignore un ancien AudioDone éventuellement produit juste avant
            // l'injection du vrai message répondeur.
            if (
              !this.prospectVoicemailInjectedAt ||
              Date.now() - this.prospectVoicemailInjectedAt < 500
            ) {
              return;
            }
            this.voicemailMessageLeft = true;
            this.serviceOutcome.voicemailMessageLeft = true;
            this.state.prospectOutcomes?.set?.(this.prospectId, {
              type: "voicemail",
              messageLeft: true,
              at: Date.now(),
            });
          }
          return this.end(this.pendingHangupReason || "fin_normale");
        }
        if (this.voicemailPending && !this.finished) this.startVoicemailRecording();
      });
    });
    this.dg.on("functionCall", (name, id, args) => {
      if (name === "transfer_to_human") {
        void this.transferToHuman(id, args);
      } else if (name === "end_call") {
        if (
          this.callPurpose === "public_prospecting" &&
          !canEndPublicProspecting({
            lastUserText: this.lastUserText,
            lastAssistantText: this.lastAssistantText,
            websiteMentioned: this.publicWebsiteMentioned,
          })
        ) {
          this.dg.sendFunctionResponse(
            id,
            JSON.stringify({
              success: false,
              continue_conversation: true,
              message:
                "Ne raccrochez pas maintenant. Présentez d'abord Allô Client point fr. Si vous venez de proposer une démonstration, attendez la réponse de la personne.",
            }),
          );
          return;
        }
        this.dg.sendFunctionResponse(id, "ok");
        this.pendingHangup = true;
        this.pendingHangupReason = "fin_normale";
        this.hangupTimer = setTimeout(() => void this.end("fin_normale"), 15000);
      } else {
        void this.runBusinessTool(name, id, args);
      }
    });
    this.dg.on("error", (err) => {
      logError("Erreur moteur vocal", { call: callId, message: err?.message || "Erreur distante" });
      this.state.deepgramOk = false;
      this.cfg.onServiceStatus?.("deepgram", false);
    });
    this.dg.on("close", (code, reason) => {
      warn("Session Deepgram fermée", { call: callId, code, reason: reason || undefined });
      if (!this.finished && !this.transferred) {
        void (async () => {
          this.state.deepgramOk = false;
          this.cfg.onServiceStatus?.("deepgram", false);
          if (!(await this.failToFallback())) await this.end("deepgram_ferme");
        })();
      }
    });
  }

  async runBusinessTool(name, functionCallId, args = {}) {
    try {
      await this.events;
      if (this.finished) return;
      if (typeof args === "string") args = JSON.parse(args);

      if (
        ["cold_prospecting", "public_prospecting"].includes(this.callPurpose) &&
        ["get_sales_calendar_availability", "request_sales_demo"].includes(name)
      ) {
        if (!this.salesDemoConsent) {
          this.dg.sendFunctionResponse(
            functionCallId,
            JSON.stringify({
              success: false,
              consent_required: true,
              message:
                "Le prospect n'a pas explicitement demandé ou accepté une démonstration. Ne supposez jamais son accord. Continuez la conversation sans lancer le calendrier.",
            }),
          );
          return;
        }

        if (!this.salesDemoPreferenceKnown) {
          this.dg.sendFunctionResponse(
            functionCallId,
            JSON.stringify({
              success: false,
              availability_required: true,
              message:
                "Demandez d'abord au prospect quel jour et quel moment lui conviennent, puis attendez sa réponse avant de consulter l'agenda.",
            }),
          );
          return;
        }
      }

      if (
        ["cold_prospecting", "public_prospecting"].includes(this.callPurpose) &&
        name === "request_sales_demo"
      ) {
        if (!isSelectedVerifiedDemoSlot({
          date: args.preferred_date,
          offeredSlots: this.salesDemoOfferedSlots,
        })) {
          this.dg.sendFunctionResponse(functionCallId, JSON.stringify({
            success: false,
            slot_not_verified: true,
            message: "Aucune réservation possible : consultez l'agenda avec get_sales_calendar_availability et demandez au prospect de choisir un créneau qui y figure. Ne confirmez ni rendez-vous ni e-mail.",
          }));
          return;
        }
        // Une adresse vide explicite signifie « demande à compléter ».
        // L'agenda enregistre alors status=requested, jamais confirmed.
        const explicitEmail = Object.hasOwn(args, "email");
        const requestedEmail = String(explicitEmail ? args.email : this.prospectContext?.email || "").trim().toLowerCase();
        if (requestedEmail) {
          if (!this.salesDemoConfirmedEmail || requestedEmail !== this.salesDemoConfirmedEmail) {
            this.dg.sendFunctionResponse(functionCallId, JSON.stringify({
              success: false,
              email_not_confirmed: true,
              message: "Adresse e-mail non confirmée. Relisez toute l'adresse exacte et attendez une réponse explicite. Après deux essais, une demande non confirmée est possible avec email vide, sans e-mail envoyé.",
            }));
            return;
          }
          args.email = this.salesDemoConfirmedEmail;
        } else {
          args.email = "";
        }
      }

      const result = await executeVoiceTool(
        this.cfg,
        {
          businessId: this.businessId,
          callId: this.channelId,
          prospectId: this.prospectId,
          contactNumber: this.contactNumber || normalizePhone(this.caller) || null,
          contactEmail: this.prospectContext?.email ?? null,
          callPurpose: this.callPurpose,
        },
        name,
        args,
      );
      const failed = Boolean(result?.error || result?.success === false);
      if (
        ["cold_prospecting", "public_prospecting"].includes(this.callPurpose) &&
        name === "get_sales_calendar_availability"
      ) {
        this.salesDemoOfferedSlots = new Set(
          !failed && Array.isArray(result?.available_slots)
            ? result.available_slots.filter((slot) => {
                const date = new Date(slot);
                return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
              }).map((slot) => new Date(slot).toISOString())
            : [],
        );
      }
      if (!failed && name === "request_sales_demo" && result?.confirmed === true) this.salesDemoBooked = true;
      this.toolHistory.push({ name, success: !failed });
      if (this.toolHistory.length > 20) this.toolHistory.shift();
      if (failed) this.serviceOutcome.toolFailures += 1;
      if (!failed && name === "create_callback_request") this.serviceOutcome.callbackCreated = true;
      if (!failed && name === "create_customer_appointment") this.serviceOutcome.appointmentCreated = true;
      this.dg.sendFunctionResponse(functionCallId, JSON.stringify(result));
    } catch (err) {
      warn("Outil métier indisponible", { name });
      this.dg.sendFunctionResponse(
        functionCallId,
        JSON.stringify({ error: "Information indisponible. Proposez un conseiller." }),
      );
    }
  }

  prepareMusicBed(kind, music, defaultVolume) {
    return prepareTelephonyMusicBed({
      cfg: this.cfg,
      kind,
      music,
      defaultVolume,
    });
  }

  prepareGreetingMusic() {
    // Le fond musical d'accueil est strictement réservé à l'accueil du
    // standard entrant. Il ne doit jamais contaminer une prospection, un
    // rappel sortant, un test sortant ou une session d'écoute opérateur.
    const isInboundStandard =
      this.callPurpose === "standard" && !this.callbackJobId;
    if (!isInboundStandard) return Promise.resolve(false);
    return this.prepareMusicBed("greeting", this.config.greeting_music, 0.18);
  }

  async stopGreetingMusic() {
    if (!this.greetingMohActive || !this.bridgeId) return;
    this.greetingMohActive = false;
    try {
      await this.ari.stopMoh?.(this.bridgeId);
    } catch (err) {
      warn("Arrêt du fond musical d'accueil impossible", {
        call: this.channelId,
        message: err?.message || String(err),
      });
    }
  }

  prepareHoldMusic() {
    // La musique d'attente n'est préparée/utilisée que pendant un vrai
    // transfert humain. Elle ne doit jamais être lancée pendant la conversation.
    return this.prepareMusicBed("hold", this.config.hold_music, 0.35);
  }

  clearHoldMessageRepeat() {
    if (this.holdMessageTimer) clearInterval(this.holdMessageTimer);
    this.holdMessageTimer = null;
  }

  scheduleHoldMessageRepeat() {
    this.clearHoldMessageRepeat();
    const seconds = Number(this.config.hold_message_repeat_seconds ?? 0);
    if (![15, 30, 60].includes(seconds) || !this.config.hold_message || !this.dg) return;
    this.holdMessageTimer = setInterval(() => {
      if (this.finished || this.transferred || !this.holdingTransfer) {
        this.clearHoldMessageRepeat();
        return;
      }
      void this.dg.injectAgentMessage(this.config.hold_message);
    }, seconds * 1000);
    this.holdMessageTimer.unref?.();
  }

  async transferToHuman(functionCallId, args = {}) {
    // Accueil et attente sont deux phases exclusives : on coupe toujours
    // l'accueil avant de démarrer une éventuelle attente de transfert.
    await this.stopGreetingMusic();
    try {
      if (typeof args === "string") args = JSON.parse(args);
    } catch {
      args = {};
    }
    const allowed = [
      this.config.transfer_number,
      ...(this.config.agent_settings?.transfers ?? []).map((x) => x.number),
      ...(this.config.agent_settings?.intents ?? [])
        .filter((x) => x?.enabled && x?.transferNumber)
        .map((x) => x.transferNumber),
    ]
      .map((x) => normalizePhone(x ?? ""))
      .filter(Boolean);
    const requested = normalizePhone(args?.number ?? "");
    const number = requested ? (allowed.includes(requested) ? requested : null) : allowed[0];
    if (!number) {
      this.dg.sendFunctionResponse(
        functionCallId,
        "Aucun numéro de transfert configuré : propose un rappel au client.",
      );
      if (this.cfg.voiceEngine === "openrouter")
        await this.dg.injectAgentMessage(
          "Je ne peux pas transférer cet appel pour le moment. Souhaitez-vous être rappelé par un conseiller ?",
        );
      return;
    }
    let hasMusic = this.config.hold_music?.type !== "none" && Boolean(this.config.hold_music?.url);
    if (hasMusic) {
      hasMusic = await this.prepareHoldMusic().catch((err) => {
        warn("Musique d'attente indisponible", { message: err.message });
        return false;
      });
    }

    let mixMode = this.config.hold_mix_mode || "message_over_music";
    // En prospection, ne jamais superposer musique + voix IA. Si un transfert
    // est nécessaire, Olivia dit d'abord son message puis la musique d'attente démarre.
    if (["cold_prospecting", "public_prospecting"].includes(this.callPurpose) && hasMusic) {
      mixMode = "message_then_music";
    }
    if (!hasMusic && (mixMode === "music_only" || mixMode === "message_over_music")) {
      mixMode = "message_only";
    }
    const hasMessage = mixMode !== "music_only" && Boolean(this.config.hold_message);
    const musicStartsFirst = hasMusic && ["message_over_music", "music_only"].includes(mixMode);

    this.dg.sendFunctionResponse(functionCallId, "Transfert en cours.");
    this.holdingTransfer = true;

    const startHoldMusic = async () => {
      if (!hasMusic) return;
      if (this.config.hold_music.loop) {
        await this.ari.startMoh(this.bridgeId, "alloclient-hold").catch(() => null);
        return;
      }
      const playback = await this.ari
        .playOnBridge(this.bridgeId, "sound:alloclient/hold")
        .catch(() => null);
      this.transferPlaybackId = playback?.id ?? null;
    };

    // Mode standard pro : la musique peut être déjà présente sous la voix.
    if (musicStartsFirst) await startHoldMusic();
    if (hasMessage) {
      await this.dg.injectAgentMessage(this.config.hold_message);
      await this.rtp.waitForDrain?.();
    }
    if (hasMusic && mixMode === "message_then_music") await startHoldMusic();
    this.scheduleHoldMessageRepeat();
    try {
      const leg = await this.ari.originateTransfer(number, `transfer,${this.bridgeId}`);
      if (!this.transferred) {
        this.pendingTransferLegId = leg.id;
        this.transferTimer = setTimeout(() => void this.onHumanUnavailable(leg.id), 31000);
      }
    } catch (err) {
      logError("Transfert impossible", { message: err.message });
      this.clearHoldMessageRepeat();
      if (this.transferPlaybackId) await this.ari.stopPlayback(this.transferPlaybackId);
      await this.ari.stopMoh?.(this.bridgeId);
      this.holdingTransfer = false;
      this.dg.injectAgentMessage(
        "Aucun conseiller n'est disponible pour le moment. Souhaitez-vous être rappelé ?",
      );
    }
  }

  // Appelé quand l'humain décroche (StasisStart avec l'argument "transfer").
  async onTransferAnswered(humanChannelId) {
    if (this.finished) {
      await this.ari.hangup(humanChannelId);
      return;
    }
    await this.ari.answer(this.channelId);
    this.clearHoldMessageRepeat();
    if (this.transferPlaybackId) await this.ari.stopPlayback(this.transferPlaybackId);
    await this.ari.stopMoh?.(this.bridgeId);
    await this.ari.addToBridge(this.bridgeId, humanChannelId).catch(() => null);
    // L'agent IA se retire de la conversation.
    this.transferred = true;
    this.serviceOutcome.transferred = true;
    clearTimeout(this.transferTimer);
    this.pendingTransferLegId = null;
    this.humanChannelId = humanChannelId;
    this.humanReady?.();
    this.dg?.close();
    if (this.agentChannelId) await this.ari.hangup(this.agentChannelId);
    info("Transfert réussi vers un humain", { call: this.channelId });
  }
  async onHumanUnavailable(channelId) {
    if (this.pendingHumanLegId === channelId) {
      this.humanReady?.(false);
      return;
    }
    if (this.humanChannelId === channelId) {
      await this.end("conseiller_raccroche");
      return;
    }
    if (this.pendingTransferLegId !== channelId || this.finished) return;
    this.pendingTransferLegId = null;
    clearTimeout(this.transferTimer);
    this.clearHoldMessageRepeat();
    await this.ari.hangup(channelId);
    await this.ari.stopMoh?.(this.bridgeId);
    if (this.transferPlaybackId) await this.ari.stopPlayback(this.transferPlaybackId);
    this.holdingTransfer = false;
    if (this.config.voicemail_enabled !== false) {
      this.voicemailPending = true;
      await this.dg?.injectAgentMessage(this.config.voicemail_message || "Laissez votre message après le signal sonore.");
    } else {
      await this.dg?.injectAgentMessage("Aucun conseiller n'est disponible pour le moment. Souhaitez-vous être rappelé ?");
    }
  }

  startVoicemailRecording() {
    if (this.voicemailRecording || this.finished) return;
    this.voicemailPending = false;
    this.voicemailRecording = true;
    this.voicemailStartedAt = Date.now();
    this.voicemailChunks = [];
    this.dg?.close();
    this.dg = null;
    const seconds = [30, 60, 120, 180].includes(Number(this.config.voicemail_max_seconds))
      ? Number(this.config.voicemail_max_seconds)
      : 120;
    this.voicemailTimer = setTimeout(() => void this.end("message_vocal"), seconds * 1000);
    this.voicemailTimer.unref?.();
    info("Enregistrement messagerie démarré", { call: this.channelId, max_seconds: seconds });
  }

  async saveVoicemail() {
    if (!this.voicemailStartedAt || !this.businessId || this.voicemailChunks.length === 0) return false;
    const payload = Buffer.concat(this.voicemailChunks);
    const durationSeconds = Math.max(1, Math.round(payload.length / 8000));
    return this.postEvent({
      event: "voicemail",
      call_id: this.channelId,
      business_id: this.businessId,
      caller_number: this.caller,
      duration_seconds: durationSeconds,
      audio_base64: mulawWav(payload).toString("base64"),
    });
  }

  async end(reason) {
    if (this.finished) return;
    this.finished = true;
    this.humanReady?.();
    clearTimeout(this.humanTimer);
    clearTimeout(this.transferTimer);
    clearTimeout(this.hangupTimer);
    clearTimeout(this.greetingGuardTimer);
    clearTimeout(this.greetingKickTimer);
    clearTimeout(this.maxDurationTimer);
    clearTimeout(this.responseWatchdogTimer);
    clearTimeout(this.voicemailTimer);
    clearTimeout(this.prospectVoicemailDelayTimer);
    this.clearHoldMessageRepeat();
    await this.stopGreetingMusic();
    const metrics = this.metrics.snapshot(reason, this.rtp.stats);
    this.state.lastCallMetrics = metrics;
    info("Mesures appel", metrics);
    void persistMetrics(metrics).catch((err) =>
      warn("Tracking non persiste", { message: err.message }),
    );
    this.rtp.reset();
    this.dg?.close();
    if (this.agentChannelId) await this.ari.hangup(this.agentChannelId);
    await this.ari.hangup(this.channelId);
    if (this.humanChannelId) await this.ari.hangup(this.humanChannelId);
    if (this.bridgeId) await this.ari.destroyBridge(this.bridgeId);
    if (this.reserved) this.state.activeCalls = Math.max(0, this.state.activeCalls - 1);
    const durationSeconds = Math.round((Date.now() - this.startedAt) / 1000);
    const voicemailSaved = await this.saveVoicemail().catch((err) => {
      warn("Message vocal non enregistré", { call: this.channelId, message: err.message });
      return false;
    });
    this.state.lastCall = { id: this.channelId, at: new Date().toISOString() };
    if (this.callPurpose === "cold_prospecting" && this.prospectId) {
      const type = reason === "contexte_prospect_invalide"
        ? "failed"
        : this.answeringMachineDetected
          ? "voicemail"
          : this.serviceOutcome.transferred
            ? "transferred"
            : "answered";
      this.state.prospectOutcomes?.set?.(this.prospectId, {
        type,
        messageLeft: Boolean(this.voicemailMessageLeft),
        message:
          type === "failed"
            ? "Appel annulé : contexte prospect absent ou incohérent."
            : type === "transferred"
              ? "Appel transféré."
              : type === "answered"
                ? "Appel répondu et terminé."
                : undefined,
        at: Date.now(),
      });
    }
    const toolNames = [...new Set(this.toolHistory.filter((item) => item.success).map((item) => item.name))];
    const request = this.customerMessages[0] || null;
    const serviceSummary =
      this.callPurpose === "standard"
        ? [
            request ? `Demande : ${request}` : "Demande client non identifiée.",
            toolNames.length ? `Actions : ${toolNames.join(", ")}.` : "Aucune action métier exécutée.",
            this.serviceOutcome.transferred
              ? "Résultat : transfert humain."
              : this.serviceOutcome.callbackCreated
                ? "Résultat : rappel demandé."
                : this.serviceOutcome.appointmentCreated
                  ? "Résultat : rendez-vous demandé."
                  : this.serviceOutcome.toolFailures > 0
                    ? "Résultat : au moins une action métier a échoué."
                    : reason === "fin_normale"
                      ? "Résultat : appel terminé sans escalade."
                      : voicemailSaved
                        ? "Résultat : message vocal enregistré."
                        : `Résultat : appel terminé (${reason}).`,
          ].join(" ")
        : this.callPurpose === "cold_prospecting" && this.answeringMachineDetected
          ? this.voicemailMessageLeft
            ? `Messagerie prospect détectée · message de prospection laissé par Olivia · ${durationSeconds} s.`
            : `Messagerie prospect détectée · message non confirmé · ${durationSeconds} s.`
          : `Appel ${reason === "fin_normale" ? "terminé normalement" : `terminé (${reason})`} — ${this.turns} messages conversationnels, ${durationSeconds} s.`;
    await this.postEvent({
      event: "call_ended",
      call_id: this.channelId,
      business_id: this.businessId ?? undefined,
      duration_seconds: durationSeconds,
      summary: serviceSummary.slice(0, 2000),
      service_outcome: {
        reason,
        request,
        tools: this.toolHistory,
        transferred: this.serviceOutcome.transferred,
        callback_created: this.serviceOutcome.callbackCreated,
        appointment_created: this.serviceOutcome.appointmentCreated,
        tool_failures: this.serviceOutcome.toolFailures,
        response_avg_ms: metrics.response_avg_ms,
        interruptions: metrics.interruptions,
        answering_machine: this.serviceOutcome.answeringMachine,
        voicemail_message_left: this.serviceOutcome.voicemailMessageLeft,
      },
    });
    info("Appel terminé", { call: this.channelId, reason, durationSeconds });
  }
}
