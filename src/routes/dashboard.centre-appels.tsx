import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  BookUser,
  Building2,
  CircleDot,
  Clock3,
  ContactRound,
  Delete,
  Download,
  Headphones,
  Headset,
  Inbox,
  History,
  Layers3,
  Mail,
  MessageSquareText,
  Music,
  Mic,
  Mic2,
  MicOff,
  Pause,
  Phone,
  PhoneCall,
  PhoneForwarded,
  PhoneIncoming,
  PhoneOff,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  UserRound,
  UsersRound,
  Volume2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
  TelephonySettings,
  type TelephonyAudioSection,
} from "@/components/dashboard/telephony-settings";
import { LogoMark } from "@/components/logo-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  deleteCallCenterContact,
  getOperatorSipConfig,
  importCallCenterContactsFromStores,
  listCallCenterContacts,
  prepareOperatorHoldAudio,
  recordOperatorCallEvent,
  requestProspectLiveMonitor,
  saveCallCenterContact,
  type CallCenterContact,
  getAiReception,
  setAiReception,
} from "@/lib/call-center.functions";
import { listLiveCalls, type LiveCall } from "@/lib/calls.functions";
import { getGatewayStatus } from "@/lib/gateway.functions";
import {
  getLineActivationState,
  getTelephonyConfig,
  saveTelephonyConfig,
} from "@/lib/telephony.functions";
import {
  callSalesProspect,
  getSalesProspectForCall,
} from "@/lib/prospects.functions";
import { cn } from "@/lib/utils";
import {
  requestCallNotificationPermission,
  showIncomingCallNotification,
  startIncomingRing,
  startRingback,
} from "@/lib/incoming-ring";

export const Route = createFileRoute("/dashboard/centre-appels")({
  validateSearch: (search: Record<string, unknown>): { prospect?: string; auto?: "1" } => {
    const prospect =
      typeof search["prospect"] === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        search["prospect"],
      )
        ? search["prospect"]
        : undefined;
    const rawAuto = search["auto"];
    const autoEnabled =
      rawAuto === "1" ||
      rawAuto === 1 ||
      rawAuto === true ||
      rawAuto === '"1"' ||
      rawAuto === "true";
    return {
      ...(prospect ? { prospect } : {}),
      ...(autoEnabled ? { auto: "1" as const } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Centre d’appels — AlloClient" },
      {
        name: "description",
        content:
          "Softphone opérateur AlloClient : appels WebRTC, annuaire, historique et clients e-commerce.",
      },
      { property: "og:title", content: "Centre d’appels — AlloClient" },
      {
        property: "og:description",
        content: "Poste opérateur AlloClient pour gérer les appels, contacts et transferts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CallCenterPage,
});

type OperatorStatus = "available" | "busy" | "away";
type CallState = "idle" | "incoming" | "ringing" | "connected" | "failed";
type WorkspaceView = "phone" | "contacts" | "history" | "stats";

const TERMINAL_CALL_STATUSES = new Set([
  "termine",
  "echec",
  "repondu",
  "messagerie",
  "telephone_eteint",
  "injoignable",
  "occupe",
  "refuse",
  "sans_reponse",
  "transfere",
]);

const CALL_STATUS_LABELS: Record<string, string> = {
  callback_pending: "En attente",
  callback_processing: "Composition",
  callback_dispatched: "Appel lancé",
  sonnerie: "Sonnerie",
  en_cours: "Répondu · en ligne",
  repondu: "Répondu",
  messagerie: "Messagerie",
  telephone_eteint: "Téléphone éteint",
  injoignable: "Injoignable",
  occupe: "Occupé",
  refuse: "Refusé",
  sans_reponse: "Sans réponse",
  transfere: "Transféré",
  termine: "Terminé",
  echec: "Échec",
};

const callStatusLabel = (status: string) => CALL_STATUS_LABELS[status] ?? status;

const TERMINAL_MONITOR_STATUSES = new Set([
  "voicemail",
  "answered",
  "transferred",
  "phone_off",
  "unreachable",
  "busy",
  "rejected",
  "no_answer",
  "ended",
]);

const monitorStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    voicemail: "Messagerie détectée",
    answered: "Répondu",
    transferred: "Transféré",
    phone_off: "Téléphone éteint",
    unreachable: "Injoignable",
    busy: "Occupé",
    rejected: "Refusé",
    no_answer: "Sans réponse",
    ended: "Terminé",
  };
  return labels[status] ?? status;
};

const CALLING_COUNTRIES = [
  { code: "FR", flag: "🇫🇷", name: "France", callingCode: "+33", example: "06 12 34 56 78" },
  { code: "BE", flag: "🇧🇪", name: "Belgique", callingCode: "+32", example: "0470 12 34 56" },
  { code: "CH", flag: "🇨🇭", name: "Suisse", callingCode: "+41", example: "079 123 45 67" },
  { code: "LU", flag: "🇱🇺", name: "Luxembourg", callingCode: "+352", example: "621 123 456" },
  { code: "DE", flag: "🇩🇪", name: "Allemagne", callingCode: "+49", example: "0151 23456789" },
  { code: "ES", flag: "🇪🇸", name: "Espagne", callingCode: "+34", example: "612 34 56 78" },
  { code: "IT", flag: "🇮🇹", name: "Italie", callingCode: "+39", example: "312 345 6789" },
  { code: "GB", flag: "🇬🇧", name: "Royaume-Uni", callingCode: "+44", example: "07123 456789" },
  { code: "PT", flag: "🇵🇹", name: "Portugal", callingCode: "+351", example: "912 345 678" },
  { code: "NL", flag: "🇳🇱", name: "Pays-Bas", callingCode: "+31", example: "06 12345678" },
  { code: "IE", flag: "🇮🇪", name: "Irlande", callingCode: "+353", example: "085 123 4567" },
  { code: "US", flag: "🇺🇸", name: "États-Unis / Canada", callingCode: "+1", example: "202 555 0123" },
  { code: "MA", flag: "🇲🇦", name: "Maroc", callingCode: "+212", example: "06 12 34 56 78" },
  { code: "DZ", flag: "🇩🇿", name: "Algérie", callingCode: "+213", example: "0550 12 34 56" },
  { code: "TN", flag: "🇹🇳", name: "Tunisie", callingCode: "+216", example: "20 123 456" },
] as const;

type CallingCountry = (typeof CALLING_COUNTRIES)[number];
type CallingCountryCode = CallingCountry["code"];


type SipModule = {
  UA: new (config: Record<string, unknown>) => any;
  WebSocketInterface: new (url: string) => any;
};

const JSSIP_MODULE_URL = "https://esm.sh/jssip@3.13.8?bundle";

async function loadJsSip(): Promise<SipModule> {
  const moduleUrl = JSSIP_MODULE_URL;
  const imported = (await import(/* @vite-ignore */ moduleUrl)) as any;
  const lib = imported.default ?? imported;
  const UA = imported.UA ?? lib.UA;
  const WebSocketInterface = imported.WebSocketInterface ?? lib.WebSocketInterface;
  if (!UA || !WebSocketInterface) throw new Error("Client SIP indisponible");
  return { UA, WebSocketInterface };
}

function normalizePhone(value: string, callingCode = "+33") {
  const raw = value.trim();
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";

  // Si l'opérateur colle déjà un numéro international, on respecte sa saisie.
  if (raw.startsWith("+")) {
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : "";
  }
  if (digits.startsWith("00")) {
    const internationalDigits = digits.slice(2);
    return internationalDigits.length >= 8 && internationalDigits.length <= 15
      ? `+${internationalDigits}`
      : "";
  }

  const countryDigits = callingCode.replace(/\D/g, "");
  if (!countryDigits) return "";

  // Accepte aussi un numéro saisi sans "+" mais déjà préfixé par l'indicatif.
  if (
    digits.startsWith(countryDigits) &&
    digits.length >= countryDigits.length + 7 &&
    digits.length <= 15
  ) {
    return `+${digits}`;
  }

  // Pour les formats nationaux, on retire le 0 de préfixe local avant
  // d'ajouter l'indicatif sélectionné (06... -> +336..., 0470... -> +32470...).
  const nationalDigits = digits.startsWith("0") ? digits.slice(1) : digits;
  const internationalDigits = `${countryDigits}${nationalDigits}`;
  return internationalDigits.length >= 8 && internationalDigits.length <= 15
    ? `+${internationalDigits}`
    : "";
}

function isFrenchMobile(value: string) {
  return /^\+33[67]\d{8}$/.test(normalizePhone(value));
}

function toSipDialString(value: string, callingCode = "+33") {
  const phone = normalizePhone(value, callingCode);
  if (!phone) return "";
  // téléphonique accepte les numéros français au format national et les autres au
  // format international 00XX.
  if (phone.startsWith("+33")) return `0${phone.slice(3)}`;
  return `00${phone.slice(1)}`;
}

function displayPhone(value: string) {
  const phone = normalizePhone(value);
  if (phone.startsWith("+33") && phone.length === 12) {
    const local = `0${phone.slice(3)}`;
    return local.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
  }
  return value || "—";
}

function formatDuration(seconds?: number | null) {
  if (!seconds || seconds < 1) return "00:00";
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function sourceLabel(source: string) {
  if (source === "shopify") return "Shopify";
  if (source === "woocommerce") return "WooCommerce";
  if (source === "historique") return "Historique";
  return "Manuel";
}

function CallCenterPage() {
  const { prospect: prospectId, auto: autoProspectCall } = Route.useSearch();
  const fetchCalls = useServerFn(listLiveCalls);
  const fetchStatus = useServerFn(getGatewayStatus);
  const fetchLineActivation = useServerFn(getLineActivationState);
  const fetchTelephonyConfig = useServerFn(getTelephonyConfig);
  const saveTelephony = useServerFn(saveTelephonyConfig);
  const fetchContacts = useServerFn(listCallCenterContacts);
  const fetchSipConfig = useServerFn(getOperatorSipConfig);
  const saveContact = useServerFn(saveCallCenterContact);
  const deleteContact = useServerFn(deleteCallCenterContact);
  const importContacts = useServerFn(importCallCenterContactsFromStores);
  const recordCall = useServerFn(recordOperatorCallEvent);
  const prepareHoldAudio = useServerFn(prepareOperatorHoldAudio);
  const fetchProspectForCall = useServerFn(getSalesProspectForCall);
  const launchAiProspectCall = useServerFn(callSalesProspect);
  const requestLiveMonitor = useServerFn(requestProspectLiveMonitor);

  const [operatorStatus, setOperatorStatus] = useState<OperatorStatus>("available");
  const [activeView, setActiveView] = useState<WorkspaceView>("phone");
  const [search, setSearch] = useState("");
  const [dialNumber, setDialNumber] = useState("");
  const [callingCountryCode, setCallingCountryCode] = useState<CallingCountryCode>("FR");
  const [callState, setCallState] = useState<CallState>("idle");
  const [remotePhone, setRemotePhone] = useState("");
  const [callSeconds, setCallSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [onHold, setOnHold] = useState(false);
  const [callNotes, setCallNotes] = useState("");
  const [voipRegistered, setVoipRegistered] = useState(false);
  const [voipError, setVoipError] = useState("");
  const [microphoneReady, setMicrophoneReady] = useState(false);
  const [microphoneError, setMicrophoneError] = useState("");
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [selectedContact, setSelectedContact] = useState<CallCenterContact | null>(null);
  const [showContactForm, setShowContactForm] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: "",
    company: "",
    phone: "",
    email: "",
    notes: "",
  });
  const [savingContact, setSavingContact] = useState(false);
  const [importingContacts, setImportingContacts] = useState(false);
  const [showAudioStudio, setShowAudioStudio] = useState(false);
  const [audioSection, setAudioSection] = useState<Exclude<TelephonyAudioSection, "all">>("studio");
  const [savingVoice, setSavingVoice] = useState(false);
  const [monitorStatus, setMonitorStatus] = useState<
    | "idle"
    | "launching"
    | "waiting"
    | "dialing"
    | "ringing"
    | "connected"
    | "voicemail"
    | "answered"
    | "transferred"
    | "phone_off"
    | "unreachable"
    | "busy"
    | "rejected"
    | "no_answer"
    | "ended"
    | "error"
  >("idle");
  const [monitorMessage, setMonitorMessage] = useState("");
  const [voicemailMessageLeft, setVoicemailMessageLeft] = useState(false);

  const testStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const uaRef = useRef<any>(null);
  const sessionRef = useRef<any>(null);
  const callNotesRef = useRef("");
  const holdAudioSyncedRef = useRef(false);
  const autoProspectStartedRef = useRef<string | null>(null);
  const monitorPollTimerRef = useRef<number | null>(null);
  const activeProspectRef = useRef<{
    id: string;
    companyName: string;
    contactName: string;
    phone: string;
  } | null>(null);
  const monitorPollAttemptRef = useRef(0);
  const sessionMetaRef = useRef<{
    callSid: string;
    direction: "inbound_operator" | "outbound_operator" | "monitor_operator";
    remotePhone: string;
    answeredAt: number | null;
    finalized: boolean;
    transferred?: boolean;
  } | null>(null);

  const gateway = useQuery({
    queryKey: ["gateway-status", "call-center"],
    queryFn: () => fetchStatus({ data: undefined }),
    refetchInterval: 10_000,
  });

  const lineActivation = useQuery({
    queryKey: ["line-activation-state", "call-center"],
    queryFn: () => fetchLineActivation(),
    refetchInterval: 20_000,
  });

  const calls = useQuery({
    queryKey: ["live-calls", "call-center"],
    queryFn: () => fetchCalls({ data: undefined }),
    refetchInterval: callState === "idle" ? 5_000 : 2_000,
  });
  const callsRefetchRef = useRef(calls.refetch);
  useEffect(() => {
    callsRefetchRef.current = calls.refetch;
  }, [calls.refetch]);

  const contacts = useQuery({
    queryKey: ["call-center-contacts"],
    queryFn: () => fetchContacts({ data: undefined }),
    refetchInterval: 30_000,
  });

  const sipConfig = useQuery({
    queryKey: ["operator-sip-config"],
    queryFn: () => fetchSipConfig({ data: undefined }),
    refetchInterval: 20_000,
  });

  const telephonyConfig = useQuery({
    queryKey: ["telephony-config", "call-center"],
    queryFn: () => fetchTelephonyConfig({ data: undefined }),
    refetchInterval: 60_000,
  });

  const prospectForCall = useQuery({
    queryKey: ["call-center-prospect", prospectId],
    queryFn: () => fetchProspectForCall({ data: { id: prospectId! } }),
    enabled: Boolean(prospectId),
    staleTime: 30_000,
  });

  const rows = calls.data?.ok ? calls.data.calls : [];
  const contactRows = contacts.data?.ok ? contacts.data.contacts : [];
  const heartbeat = gateway.data?.heartbeat;
  const heartbeatAge = heartbeat
    ? Date.now() - new Date(heartbeat.updatedAt).getTime()
    : Number.POSITIVE_INFINITY;
  const gatewayReady = Boolean(
    heartbeat &&
      heartbeatAge < 180_000 &&
      heartbeat.asteriskOk &&
      heartbeat.ovhRegistered,
  );
  const lineNumber =
    lineActivation.data?.displayNumber ||
    lineActivation.data?.lineNumber ||
    gateway.data?.ovhNumber ||
    "Numéro en préparation";

  const filteredContacts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return contactRows
      .filter((contact) =>
        !needle
          ? true
          : [
              contact.name,
              contact.company,
              contact.phone,
              contact.email,
              contact.lastOrderRef,
            ]
              .join(" ")
              .toLowerCase()
              .includes(needle),
      )
      .slice(0, 100);
  }, [contactRows, search]);

  const filteredHistory = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((call) =>
      !needle
        ? true
        : [call.from, call.to, call.summary ?? "", call.status]
            .join(" ")
            .toLowerCase()
            .includes(needle),
    );
  }, [rows, search]);

  const prepareMicrophone = async () => {
    setMicrophoneError("");
    try {
      testStreamRef.current?.getTracks().forEach((track) => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true,
      });
      testStreamRef.current = stream;
      setMicrophoneReady(true);
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((device) => device.kind === "audioinput");
      setAudioDevices(inputs);
      const activeId = stream.getAudioTracks()[0]?.getSettings().deviceId;
      if (activeId) setSelectedDeviceId(activeId);
    } catch {
      setMicrophoneReady(false);
      setMicrophoneError("Autorisez le microphone dans le navigateur.");
    }
  };

  const releaseMicrophone = () => {
    testStreamRef.current?.getTracks().forEach((track) => track.stop());
    testStreamRef.current = null;
    setMicrophoneReady(false);
    setMuted(false);
  };

  const finalizeSession = useCallback(
    async (event: "ended" | "failed", cause = "") => {
      const meta = sessionMetaRef.current;
      if (!meta || meta.finalized) return;
      meta.finalized = true;
      const isMonitor = meta.direction === "monitor_operator";
      const durationSeconds = meta.answeredAt
        ? Math.max(0, Math.round((Date.now() - meta.answeredAt) / 1000))
        : 0;

      if (!isMonitor) {
        await recordCall({
          data: {
            callSid: meta.callSid,
            direction: meta.direction as "inbound_operator" | "outbound_operator",
            remotePhone: meta.remotePhone,
            event,
            durationSeconds,
            summary:
              meta.transferred
                ? "Appel transféré"
                : callNotesRef.current.trim() ||
                  (event === "ended"
                    ? "Appel opérateur navigateur terminé"
                    : `Appel opérateur non connecté${cause ? ` · ${cause}` : ""}`),
          },
        }).catch(() => null);
      }

      sessionRef.current = null;
      sessionMetaRef.current = null;
      if (isMonitor) {
        setMonitorStatus((current) =>
          current === "voicemail" ? "voicemail" : event === "failed" ? "error" : "ended",
        );
      }
      setCallState(isMonitor ? "idle" : event === "failed" ? "failed" : "idle");
      setRemotePhone("");
      setMuted(false);
      setOnHold(false);
      setCallNotes("");
      callNotesRef.current = "";
      setCallSeconds(0);
      if (!isMonitor) {
        window.setTimeout(() => {
          setCallState((value) => (value === "failed" ? "idle" : value));
        }, 2500);
      }
      void callsRefetchRef.current();
    },
    [recordCall],
  );

  // Demande l'autorisation de notification dès que l'opérateur est disponible.
  useEffect(() => {
    if (operatorStatus === "available") requestCallNotificationPermission();
  }, [operatorStatus]);

  // Sonnerie + notification système tant que l'appel entrant n'est pas décroché.
  useEffect(() => {
    if (callState !== "incoming") return;
    const stopRing = startIncomingRing();
    const notification = showIncomingCallNotification(remotePhone, () => {});
    return () => {
      stopRing();
      notification?.close();
    };
  }, [callState, remotePhone]);

  // Tonalité de retour uniquement pour un vrai appel opérateur sortant.
  // Les sessions "monitor" d'écoute IA utilisent aussi temporairement l'état
  // "ringing" pendant leur connexion : elles ne doivent jamais jouer le "tuuut".
  useEffect(() => {
    if (
      callState !== "ringing" ||
      sessionMetaRef.current?.direction !== "outbound_operator"
    ) {
      return;
    }
    return startRingback();
  }, [callState]);

  const attachSession = useCallback(
    (session: any, inbound: boolean) => {
      if (sessionRef.current && sessionRef.current !== session) {
        try {
          session.terminate({ status_code: 486, reason_phrase: "Busy Here" });
        } catch {}
        return;
      }

      const rawRemote =
        session?.remote_identity?.uri?.user ||
        session?.request?.from?.uri?.user ||
        session?.request?.ruri?.user ||
        "";
      const isMonitor =
        inbound && String(rawRemote).trim().toLowerCase() === "monitor";
      const normalizedRemote =
        isMonitor && activeProspectRef.current?.phone
          ? activeProspectRef.current.phone
          : normalizePhone(String(rawRemote)) || String(rawRemote);
      const callSid = `operator:${crypto.randomUUID()}`;
      const direction = isMonitor
        ? ("monitor_operator" as const)
        : inbound
          ? ("inbound_operator" as const)
          : ("outbound_operator" as const);

      sessionRef.current = session;
      sessionMetaRef.current = {
        callSid,
        direction,
        remotePhone: normalizedRemote,
        answeredAt: null,
        finalized: false,
      };
      setRemotePhone(normalizedRemote);
      setCallState(isMonitor ? "ringing" : inbound ? "incoming" : "ringing");
      setCallNotes("");
      callNotesRef.current = "";
      setCallSeconds(0);

      if (!isMonitor) {
        void recordCall({
          data: {
            callSid,
            direction,
            remotePhone: normalizedRemote,
            event: "ringing",
            durationSeconds: 0,
            summary: inbound
              ? "Appel entrant vers opérateur navigateur"
              : "Appel sortant opérateur navigateur",
          },
        }).catch(() => null);
      }

      const playRemoteTrack = (event: RTCTrackEvent) => {
        const audio = remoteAudioRef.current;
        if (!audio || event.track.kind !== "audio") return;
        const stream = event.streams?.[0] ?? new MediaStream([event.track]);
        audio.srcObject = stream;
        audio.muted = false;
        audio.volume = 1;
        void audio.play().catch(() => {
          setMonitorMessage(
            "Le navigateur a bloqué l'audio. Cliquez dans la page puis relancez l'écoute.",
          );
          if (isMonitor) {
            toast.error("Audio d'écoute bloqué par le navigateur.");
          }
        });
      };

      const attachRemoteTrack = () => {
        const connection = session.connection;
        if (!connection || connection.__alloclientTrackAttached) return;
        connection.__alloclientTrackAttached = true;
        connection.addEventListener("track", playRemoteTrack);

        // Certains couples Asterisk/navigateur exposent déjà le receiver avant
        // l'événement track ou fournissent un event sans streams[].
        for (const receiver of connection.getReceivers?.() ?? []) {
          const track = receiver.track;
          if (!track || track.kind !== "audio") continue;
          playRemoteTrack({ track, streams: [] } as unknown as RTCTrackEvent);
        }
      };

      attachRemoteTrack();
      session.on?.("peerconnection", attachRemoteTrack);
      session.on?.("accepted", () => {
        const meta = sessionMetaRef.current;
        if (!meta || meta.callSid !== callSid || meta.answeredAt) return;
        meta.answeredAt = Date.now();
        setCallState("connected");
        if (isMonitor) {
          setMonitorStatus("connected");
          try {
            session.mute?.({ audio: true });
          } catch {}
          setMuted(true);
        } else {
          void recordCall({
            data: {
              callSid,
              direction,
              remotePhone: normalizedRemote,
              event: "answered",
              durationSeconds: 0,
            },
          }).catch(() => null);
        }
      });
      session.on?.("confirmed", () => {
        const meta = sessionMetaRef.current;
        if (!meta || meta.callSid !== callSid) return;
        if (!meta.answeredAt) meta.answeredAt = Date.now();
        setCallState("connected");
        if (isMonitor) {
          setMonitorStatus("connected");
          try {
            session.mute?.({ audio: true });
          } catch {}
          setMuted(true);
        }
      });
      session.on?.("ended", () => void finalizeSession("ended"));
      session.on?.("failed", (event: any) =>
        void finalizeSession("failed", String(event?.cause ?? "")),
      );

      if (isMonitor) {
        setMonitorStatus("ringing");
        try {
          session.answer({
            mediaConstraints: { audio: true, video: false },
            pcConfig: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
          });
        } catch (error) {
          void finalizeSession(
            "failed",
            error instanceof Error ? error.message : "décrochage écoute impossible",
          );
        }
      }
    },
    [finalizeSession, recordCall],
  );

  const readySipConfig = sipConfig.data?.ok && sipConfig.data.ready ? sipConfig.data : null;
  const sipReady = Boolean(readySipConfig);
  const sipWssUrl = readySipConfig?.wssUrl ?? "";
  const sipDomain = readySipConfig?.sipDomain ?? "";
  const sipUsername = readySipConfig?.username ?? "";
  const sipPassword = readySipConfig?.password ?? "";

  useEffect(() => {
    if (
      operatorStatus !== "available" ||
      !sipReady ||
      !sipWssUrl ||
      !sipDomain ||
      !sipUsername ||
      !sipPassword
    ) {
      if (!sessionRef.current) {
        try {
          uaRef.current?.stop?.();
        } catch {}
        uaRef.current = null;
        setVoipRegistered(false);
      }
      return;
    }

    let cancelled = false;
    let registrationTimer: number | null = null;
    setVoipError("");

    const clearRegistrationTimer = () => {
      if (registrationTimer !== null) window.clearTimeout(registrationTimer);
      registrationTimer = null;
    };

    void loadJsSip()
      .then(({ UA, WebSocketInterface }) => {
        if (cancelled) return;
        const socket = new WebSocketInterface(sipWssUrl);
        const ua = new UA({
          sockets: [socket],
          uri: `sip:${sipUsername}@${sipDomain}`,
          password: sipPassword,
          register: true,
          session_timers: false,
          register_expires: 120,
          connection_recovery_min_interval: 2,
          connection_recovery_max_interval: 15,
        });

        ua.on("connected", () => {
          if (!cancelled) setVoipError("");
        });
        ua.on("registered", () => {
          if (!cancelled) {
            clearRegistrationTimer();
            setVoipRegistered(true);
            setVoipError("");
          }
        });
        ua.on("unregistered", () => {
          if (!cancelled) setVoipRegistered(false);
        });
        ua.on("registrationFailed", (event: any) => {
          if (!cancelled) {
            clearRegistrationTimer();
            setVoipRegistered(false);
            setVoipError(
              `Enregistrement SIP refusé : ${String(event?.cause ?? "cause inconnue")}`,
            );
          }
        });
        ua.on("disconnected", () => {
          if (!cancelled) {
            setVoipRegistered(false);
            setVoipError("WebRTC déconnecté. Reconnexion automatique…");
          }
        });
        ua.on("newRTCSession", (event: any) => {
          attachSession(event.session, event.originator === "remote");
        });

        uaRef.current = ua;
        ua.start();
        registrationTimer = window.setTimeout(() => {
          if (!cancelled && !ua.isRegistered?.()) {
            setVoipRegistered(false);
            setVoipError(
              "Le serveur WebRTC est joignable, mais le poste SIP ne s'est pas enregistré.",
            );
          }
        }, 10_000);
      })
      .catch((error) => {
        if (!cancelled) {
          setVoipRegistered(false);
          setVoipError(
            error instanceof Error
              ? `Chargement du poste téléphonique impossible : ${error.message}`
              : "WebRTC indisponible",
          );
        }
      });

    return () => {
      cancelled = true;
      clearRegistrationTimer();
      if (!sessionRef.current) {
        try {
          uaRef.current?.stop?.();
        } catch {}
        uaRef.current = null;
        setVoipRegistered(false);
      }
    };
  }, [
    attachSession,
    operatorStatus,
    sipDomain,
    sipPassword,
    sipReady,
    sipUsername,
    sipWssUrl,
  ]);

  useEffect(() => {
    if (!sipConfig.data?.ready || holdAudioSyncedRef.current) return;
    holdAudioSyncedRef.current = true;
    void prepareHoldAudio({ data: undefined }).then((result) => {
      if (!result.ok) {
        holdAudioSyncedRef.current = false;
        console.warn("[call-center] musique d'attente non synchronisée", result.message);
      }
    });
  }, [prepareHoldAudio, sipConfig.data?.ready]);

  useEffect(() => {
    if (callState !== "connected") return;
    const timer = window.setInterval(() => setCallSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  useEffect(
    () => () => {
      if (monitorPollTimerRef.current !== null) {
        window.clearTimeout(monitorPollTimerRef.current);
        monitorPollTimerRef.current = null;
      }
      testStreamRef.current?.getTracks().forEach((track) => track.stop());
      try {
        sessionRef.current?.terminate?.();
      } catch {}
      try {
        uaRef.current?.stop?.();
      } catch {}
    },
    [],
  );

  const startOutboundCall = () => {
    const callingCountry =
      CALLING_COUNTRIES.find((country) => country.code === callingCountryCode) ??
      CALLING_COUNTRIES[0];
    const phone = normalizePhone(dialNumber, callingCountry.callingCode);
    const dial = toSipDialString(dialNumber, callingCountry.callingCode);
    const config = sipConfig.data;
    if (!phone || !dial) {
      toast.error("Saisissez un numéro valide.");
      return;
    }
    if (config?.ready && config.outboundBlocked) {
      toast.error("Votre forfait ne permet pas les appels sortants. Choisissez Pro ou Volume.");
      return;
    }
    if (isFrenchMobile(phone) && config?.ready && config.mobileBlocked) {
      toast.error(
        "Crédit d'appels mobiles épuisé. Rechargez depuis Abonnement ou activez la recharge automatique.",
      );
      return;
    }
    if (!voipRegistered || !uaRef.current || !config?.ready || !config.sipDomain) {
      toast.error("Le poste WebRTC n'est pas enregistré.");
      return;
    }
    if (sessionRef.current) {
      toast.error("Un appel est déjà en cours.");
      return;
    }
    setDialNumber(phone);
    try {
      uaRef.current.call(`sip:${dial}@${config.sipDomain}`, {
        mediaConstraints: { audio: true, video: false },
        pcConfig: {
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        },
        rtcOfferConstraints: { offerToReceiveAudio: true, offerToReceiveVideo: false },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de lancer l'appel.");
    }
  };

  const scheduleProspectMonitorPoll = useCallback(
    (targetProspectId: string) => {
      if (monitorPollTimerRef.current !== null) {
        window.clearTimeout(monitorPollTimerRef.current);
        monitorPollTimerRef.current = null;
      }
      monitorPollAttemptRef.current = 0;

      const tick = async () => {
        if (activeProspectRef.current?.id !== targetProspectId) return;
        monitorPollAttemptRef.current += 1;

        const result = await requestLiveMonitor({
          data: { prospectId: targetProspectId },
        }).catch(() => null);

        if (!result) {
          setMonitorStatus("error");
          toast.error("Impossible de joindre la passerelle d'écoute.");
          return;
        }

        if (!result.ok) {
          setMonitorStatus("error");
          toast.error(result.message || "Écoute en direct indisponible.");
          return;
        }

        setMonitorMessage(result.message || "");

        if (result.status === "voicemail") {
          setMonitorStatus("voicemail");
          setVoicemailMessageLeft(Boolean(result.voicemailMessageLeft));
          if (result.voicemailMessageLeft) {
            toast.info("Messagerie détectée · Olivia a laissé le message.");
            void callsRefetchRef.current();
            return;
          }
        } else if (result.status === "connected") {
          setMonitorStatus("connected");
        } else if (result.status === "dialing") {
          setMonitorStatus("dialing");
        } else if (result.status === "ringing" || result.monitoring) {
          setMonitorStatus("ringing");
        } else if (
          [
            "answered",
            "transferred",
            "phone_off",
            "unreachable",
            "busy",
            "rejected",
            "no_answer",
            "ended",
          ].includes(result.status)
        ) {
          setMonitorStatus(result.status as
            | "answered"
            | "transferred"
            | "phone_off"
            | "unreachable"
            | "busy"
            | "rejected"
            | "no_answer"
            | "ended");
          if (result.status === "phone_off") toast.info("Téléphone éteint ou abonné absent.");
          else if (result.status === "unreachable") toast.info("Téléphone injoignable.");
          else if (result.status === "busy") toast.info("Ligne occupée.");
          else if (result.status === "rejected") toast.info("Appel refusé.");
          else if (result.status === "no_answer") toast.info("Aucune réponse.");
          void callsRefetchRef.current();
          return;
        } else {
          setMonitorStatus("waiting");
        }

        if (monitorPollAttemptRef.current >= 90) {
          if (result.status !== "voicemail") {
            setMonitorStatus("error");
            toast.error(
              "Le prospect n'a pas décroché ou l'écoute n'a pas pu être connectée.",
            );
          }
          return;
        }

        monitorPollTimerRef.current = window.setTimeout(() => {
          void tick();
        }, 1000);
      };

      void tick();
    },
    [requestLiveMonitor],
  );

  const listenLiveInbound = useCallback(async () => {
    setMonitorStatus("launching");
    const result = await requestLiveMonitor({ data: {} }).catch(() => null);
    if (!result?.ok) {
      setMonitorStatus("error");
      toast.error(result?.message || "Écoute en direct indisponible.");
      return;
    }
    if (!result.monitoring) {
      setMonitorStatus("idle");
      toast.info(result.message || "Aucun appel IA en cours.");
      return;
    }
    setMonitorStatus(result.status === "connected" ? "connected" : "ringing");
    toast.success("Écoute de l'appel IA en cours de connexion…");
  }, [requestLiveMonitor]);

  const startProspectCall = useCallback(async () => {
    const result = prospectForCall.data;
    if (!result?.ok) {
      if (result?.message) toast.error(result.message);
      return false;
    }
    if (!voipRegistered || !uaRef.current) {
      setMonitorStatus("waiting");
      return false;
    }
    if (sessionRef.current || callState !== "idle") return false;

    const phone = result.prospect.phone;
    if (!normalizePhone(phone)) {
      toast.error("Numéro du prospect invalide.");
      return false;
    }

    setActiveView("phone");
    setDialNumber(phone);
    setMonitorStatus("launching");
    setMonitorMessage("");
    setVoicemailMessageLeft(false);
    activeProspectRef.current = {
      id: result.prospect.id,
      companyName: result.prospect.companyName,
      contactName: result.prospect.contactName,
      phone,
    };

    const launched = await launchAiProspectCall({
      data: { id: result.prospect.id },
    }).catch(() => null);

    if (!launched?.ok) {
      activeProspectRef.current = null;
      setMonitorStatus("error");
      toast.error(launched?.message || "Impossible de lancer l'appel IA.");
      return false;
    }

    setMonitorStatus("waiting");
    toast.success("Olivia appelle le prospect. Écoute automatique dès le décroché.");
    scheduleProspectMonitorPoll(result.prospect.id);
    return true;
  }, [
    callState,
    launchAiProspectCall,
    prospectForCall.data,
    scheduleProspectMonitorPoll,
    voipRegistered,
  ]);

  useEffect(() => {
    const result = prospectForCall.data;
    if (!prospectId || !result?.ok) return;
    setActiveView("phone");
    setDialNumber(result.prospect.phone);
  }, [prospectForCall.data, prospectId]);

  useEffect(() => {
    if (
      autoProspectCall !== "1" ||
      !prospectId ||
      autoProspectStartedRef.current === prospectId ||
      !prospectForCall.data?.ok ||
      !voipRegistered ||
      callState !== "idle"
    ) {
      return;
    }

    // « Appeler depuis Call Center » : l'opérateur appelle lui-même le prospect
    // via le poste WebRTC (pas l'IA).
    const phone = normalizePhone(prospectForCall.data.prospect.phone);
    const config = sipConfig.data;
    if (!phone || !uaRef.current || !config?.ready || !config.sipDomain) return;
    if (config.outboundBlocked) {
      autoProspectStartedRef.current = prospectId;
      toast.error("Votre forfait ne permet pas les appels sortants.");
      return;
    }
    if (isFrenchMobile(phone) && config.mobileBlocked) {
      autoProspectStartedRef.current = prospectId;
      toast.error("Crédit d'appels mobiles épuisé. Rechargez depuis Abonnement.");
      return;
    }
    autoProspectStartedRef.current = prospectId;
    try {
      uaRef.current.call(`sip:${toSipDialString(phone)}@${config.sipDomain}`, {
        mediaConstraints: { audio: true, video: false },
        pcConfig: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
      });
      toast.success(`Appel vers ${prospectForCall.data.prospect.companyName}…`);
    } catch {
      autoProspectStartedRef.current = null;
      toast.error("Impossible de lancer l'appel.");
    }
  }, [
    autoProspectCall,
    callState,
    prospectForCall.data,
    prospectId,
    sipConfig.data,
    voipRegistered,
  ]);

  const answerIncoming = () => {
    const session = sessionRef.current;
    if (!session || callState !== "incoming") return;
    try {
      session.answer({
        mediaConstraints: { audio: true, video: false },
        pcConfig: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
      });
    } catch {
      toast.error("Décrochage impossible.");
    }
  };

  const hangup = () => {
    try {
      sessionRef.current?.terminate?.();
    } catch {
      void finalizeSession("ended");
    }
  };

  const toggleMute = () => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      if (muted) session.unmute?.({ audio: true });
      else session.mute?.({ audio: true });
      setMuted(!muted);
    } catch {
      toast.error("Impossible de modifier le micro.");
    }
  };

  const toggleHold = () => {
    const session = sessionRef.current;
    if (!session) return;
    try {
      if (onHold) session.unhold?.({ useUpdate: false });
      else session.hold?.({ useUpdate: false });
      setOnHold(!onHold);
    } catch {
      toast.error("Mise en attente impossible.");
    }
  };

  const transferCall = (target: string) => {
    const session = sessionRef.current;
    const config = sipConfig.data;
    const dial = toSipDialString(target);
    if (!session || callState !== "connected") {
      toast.error("Aucun appel connecté à transférer.");
      return;
    }
    if (!dial || !config?.ready || !config.sipDomain) {
      toast.error("Numéro de transfert invalide.");
      return;
    }
    try {
      session.refer?.(`sip:${dial}@${config.sipDomain}`);
      if (sessionMetaRef.current) sessionMetaRef.current.transferred = true;
      callNotesRef.current = "Appel transféré";
      toast.success("Transfert demandé.");
    } catch {
      toast.error("Le transfert n'a pas pu être lancé.");
    }
  };

  const sendDtmf = (digit: string) => {
    if (callState === "connected" && sessionRef.current) {
      try {
        sessionRef.current.sendDTMF?.(digit, { duration: 120, interToneGap: 70 });
      } catch {}
      return;
    }
    setDialNumber((value) => (value + digit).slice(0, 24));
  };

  const callContact = (contact: CallCenterContact) => {
    setSelectedContact(contact);
    setDialNumber(contact.phone);
    const phone = normalizePhone(contact.phone);
    if (!phone) return;
    window.setTimeout(() => {
      const dial = toSipDialString(phone);
      const config = sipConfig.data;
      if (!voipRegistered || !uaRef.current || !config?.ready || !config.sipDomain) {
        toast.error("Le poste WebRTC n'est pas enregistré.");
        return;
      }
      if (config.outboundBlocked) {
        toast.error("Votre forfait ne permet pas les appels sortants.");
        return;
      }
      if (isFrenchMobile(phone) && config.mobileBlocked) {
        toast.error(
          "Crédit d'appels mobiles épuisé. Rechargez depuis Abonnement ou activez la recharge automatique.",
        );
        return;
      }
      try {
        uaRef.current.call(`sip:${dial}@${config.sipDomain}`, {
          mediaConstraints: { audio: true, video: false },
          pcConfig: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
        });
      } catch {
        toast.error("Impossible de lancer l'appel.");
      }
    }, 0);
  };

  const submitContact = async () => {
    if (!contactForm.name.trim() || !contactForm.phone.trim()) {
      toast.error("Nom et téléphone requis.");
      return;
    }
    setSavingContact(true);
    try {
      const result = await saveContact({ data: contactForm });
      result.ok ? toast.success(result.message) : toast.error(result.message);
      if (result.ok) {
        setContactForm({ name: "", company: "", phone: "", email: "", notes: "" });
        setShowContactForm(false);
        await contacts.refetch();
      }
    } finally {
      setSavingContact(false);
    }
  };

  const runImport = async () => {
    setImportingContacts(true);
    try {
      const result = await importContacts({ data: undefined });
      result.ok ? toast.success(result.message) : toast.error(result.message);
      await contacts.refetch();
    } finally {
      setImportingContacts(false);
    }
  };

  const removeContact = async (contact: CallCenterContact) => {
    if (contact.id.startsWith("history:")) return;
    const result = await deleteContact({ data: { id: contact.id } });
    result.ok ? toast.success(result.message) : toast.error(result.message);
    if (result.ok) {
      if (selectedContact?.id === contact.id) setSelectedContact(null);
      await contacts.refetch();
    }
  };

  const currentVoiceGender =
    telephonyConfig.data?.ok ? telephonyConfig.data.config.voiceGender : "femme";

  const updateVoiceGender = async (voiceGender: "femme" | "homme") => {
    if (savingVoice || currentVoiceGender === voiceGender) return;
    if (!telephonyConfig.data?.ok) {
      toast.error("La configuration téléphonique n'est pas disponible.");
      return;
    }

    setSavingVoice(true);
    try {
      const result = await saveTelephony({
        data: {
          ...telephonyConfig.data.config,
          voiceGender,
        },
      });
      if (!result.ok) {
        toast.error(result.message || "Impossible de modifier la voix.");
        return;
      }
      await telephonyConfig.refetch();
      toast.success(voiceGender === "femme" ? "Olivia est activée." : "Voix masculine activée.");
    } finally {
      setSavingVoice(false);
    }
  };

  const isInCall = callState === "incoming" || callState === "ringing" || callState === "connected";
  const isLiveMonitor =
    ["connected", "voicemail"].includes(monitorStatus) && callState === "connected";
  const isVoicemailMonitor = monitorStatus === "voicemail";

  const activeCalls = rows.filter(
    (call) =>
      !TERMINAL_CALL_STATUSES.has(call.status) &&
      !call.direction?.startsWith("outbound") &&
      !call.callSid.startsWith("operator:") &&
      Date.now() - new Date(call.startedAt).getTime() < 15 * 60_000,
  );
  const liveInboundSid = activeCalls[0]?.callSid ?? null;
  const autoListenedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!liveInboundSid || autoListenedRef.current === liveInboundSid) return;
    if (operatorStatus !== "available" || !voipRegistered || isInCall) return;
    autoListenedRef.current = liveInboundSid;
    void listenLiveInbound();
  }, [liveInboundSid, operatorStatus, voipRegistered, isInCall, listenLiveInbound]);
  const recentCalls = rows.filter((call) => TERMINAL_CALL_STATUSES.has(call.status)).slice(0, 5);
  const answeredCalls = rows.filter((call) => (call.durationSeconds ?? 0) > 0);
  const averageDuration = answeredCalls.length
    ? Math.round(answeredCalls.reduce((total, call) => total + (call.durationSeconds ?? 0), 0) / answeredCalls.length)
    : 0;

  return (
    <div className="fixed inset-0 z-[80] flex min-h-dvh flex-col overflow-hidden bg-muted text-foreground">
      <audio ref={remoteAudioRef} autoPlay playsInline preload="auto" className="hidden" />
      <h1 className="sr-only">Centre d’appels AlloClient</h1>

      <header className="flex h-16 shrink-0 items-center border-b border-border bg-background px-4 lg:px-6">
        <Link to="/dashboard" className="flex shrink-0 items-center gap-2.5" aria-label="Retour au tableau de bord">
          <LogoMark className="h-9 w-9" />
          <span className="font-display text-lg font-bold">AlloClient</span>
        </Link>
        <div className="mx-5 hidden h-7 w-px bg-border lg:block" />
        <div className="hidden min-w-0 lg:block">
          <p className="text-sm font-semibold">Centre d’appels</p>
          <p className="truncate text-[11px] text-muted-foreground">{lineNumber}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className={cn("hidden items-center gap-2 text-xs font-medium sm:flex", voipRegistered ? "text-foreground" : "text-muted-foreground")}>
            <span className={cn("h-2 w-2 rounded-full", voipRegistered ? "bg-accent" : gatewayReady ? "bg-chart-4" : "bg-destructive")} />
            {voipRegistered ? "Poste connecté" : gatewayReady ? "Connexion du poste…" : "Téléphonie à vérifier"}
          </span>
          <Button variant="ghost" size="icon" onClick={() => void sipConfig.refetch()} title="Actualiser la connexion" className="h-9 w-9">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            variant={showAudioStudio ? "default" : "outline"}
            size="sm"
            onClick={() => {
              if (showAudioStudio) {
                setShowAudioStudio(false);
              } else {
                setAudioSection("studio");
                setShowAudioStudio(true);
              }
            }}
            className="hidden h-9 sm:flex"
          >
            <Music className="mr-2 h-4 w-4" /> Accueil et attente
          </Button>
          <Button asChild variant="outline" size="sm" className="h-9">
            <Link to="/dashboard" aria-label="Retour à l’application">
              <ArrowLeft className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Retour à l’app</span>
              <span className="sm:hidden">Retour</span>
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[220px_minmax(500px,1fr)_310px] xl:grid-cols-[240px_minmax(560px,1fr)_340px]">
        <aside className="hidden min-h-0 flex-col border-r border-border bg-background p-3 lg:flex">
          <div className="rounded-lg border border-border bg-card p-2">
            <label className="block">
              <span className="sr-only">Statut opérateur</span>
              <select
                value={operatorStatus}
                disabled={isInCall}
                onChange={(event) => setOperatorStatus(event.target.value as OperatorStatus)}
                className={cn(
                  "h-8 w-full rounded-md border px-2 text-xs font-semibold outline-none disabled:opacity-50",
                  operatorStatus === "available" && "border-accent/60 bg-accent/25 text-foreground",
                  operatorStatus === "busy" && "border-destructive/60 bg-destructive/15 text-foreground",
                  operatorStatus === "away" && "border-border bg-muted text-muted-foreground",
                )}
              >
                <option value="available" className="bg-background text-foreground">● Disponible</option>
                <option value="busy" className="bg-background text-foreground">● Occupé</option>
                <option value="away" className="bg-background text-foreground">● Absent</option>
              </select>
            </label>
            <AiReceptionToggle />
          </div>

          <nav className="mt-2 space-y-0.5" aria-label="Vues du centre d’appels">
            {([
              ["phone", "Téléphone", Phone],
              ["contacts", "Annuaire", BookUser],
              ["history", "Historique", History],
            ] as const).map(([view, label, Icon]) => (
              <Button
                key={view}
                variant="ghost"
                size="sm"
                onClick={() => { setShowAudioStudio(false); setActiveView(view); }}
                className={cn("h-8 w-full justify-start px-2 text-xs", activeView === view && !showAudioStudio && "bg-accent/20 text-accent-foreground")}
              >
                <Icon className="mr-2 h-3.5 w-3.5" /> {label}
              </Button>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAudioSection("studio");
                setShowAudioStudio(true);
              }}
              className={cn("h-8 w-full justify-start px-2 text-xs", showAudioStudio && "bg-accent/20 text-accent-foreground")}
            >
              <Music className="mr-2 h-3.5 w-3.5" /> Accueil et attente
            </Button>
            <div className="ml-3.5 space-y-0.5 border-l border-border pl-1.5">
              {([
                ["studio", "Studio sonore", Sparkles],
                ["greeting", "Accueil", Mic2],
                ["hold", "Attente", Layers3],
                ["voicemail", "Messagerie vocale", Inbox],
              ] as const).map(([section, label, Icon]) => (
                <Button
                  key={section}
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setAudioSection(section);
                    setShowAudioStudio(true);
                  }}
                  className={cn(
                    "h-7 w-full justify-start rounded-md px-2 text-[11px]",
                    showAudioStudio && audioSection === section
                      ? "bg-accent/20 font-semibold text-accent-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  <Icon className="mr-2 h-3 w-3" />
                  {label}
                </Button>
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setShowAudioStudio(false); setActiveView("stats"); }}
              className={cn("h-8 w-full justify-start px-2 text-xs", activeView === "stats" && !showAudioStudio && "bg-accent/20 text-accent-foreground")}
            >
              <BarChart3 className="mr-2 h-3.5 w-3.5" /> Statistiques
            </Button>
            <Button asChild variant="ghost" size="sm" className="h-8 w-full justify-start px-2 text-xs">
              <Link to="/dashboard/agent"><Settings2 className="mr-2 h-3.5 w-3.5" /> Mon agent IA</Link>
            </Button>
          </nav>

          <dl className="mt-auto grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-card p-2">
            {([
              ["Appels", String(rows.length)],
              ["Décrochés", String(answeredCalls.length)],
              ["Moyenne", formatDuration(averageDuration)],
              ["Contacts", String(contactRows.length)],
            ] as const).map(([label, value]) => (
              <div key={label} className="rounded-md bg-muted px-2 py-1.5">
                <dt className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
                <dd className="font-mono text-xs font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <main className="min-h-0 overflow-y-auto p-3 md:p-4">
          {!lineActivation.isLoading && !lineActivation.data?.lineReady ? (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-md border border-chart-4/30 bg-chart-4/10 px-4 py-3 text-sm">
              <span>Une ligne doit être attribuée avant de connecter le poste.</span>
              <Button asChild size="sm" variant="outline"><Link to="/dashboard/telephone">Configurer</Link></Button>
            </div>
          ) : voipError || sipConfig.data?.message ? (
            <div className="mb-3 rounded-md border border-chart-4/30 bg-chart-4/10 px-4 py-3 text-sm">{voipError || sipConfig.data?.message}</div>
          ) : null}

          {prospectId ? (
            <div className="mb-3 rounded-lg border border-accent/40 bg-accent/10 p-4 shadow-sm">
              {prospectForCall.isLoading ? (
                <div className="flex items-center gap-2 text-sm">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Chargement du prospect…
                </div>
              ) : prospectForCall.data?.ok ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent font-display text-sm font-bold text-ink">
                    {(prospectForCall.data.prospect.contactName || prospectForCall.data.prospect.companyName)
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      Appel prospect · {prospectForCall.data.prospect.companyName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {prospectForCall.data.prospect.contactName
                        ? `${prospectForCall.data.prospect.contactName} · `
                        : ""}
                      {displayPhone(prospectForCall.data.prospect.phone)}
                      {prospectForCall.data.prospect.activity
                        ? ` · ${prospectForCall.data.prospect.activity}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {monitorStatus === "voicemail" ? (
                      <Badge className="border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-100">
                        <MessageSquareText className="mr-1.5 h-3.5 w-3.5" />
                        {voicemailMessageLeft ? "Messagerie · message laissé" : "Messagerie détectée"}
                      </Badge>
                    ) : monitorStatus === "connected" ? (
                      <Badge className="bg-accent text-ink hover:bg-accent">
                        <Headphones className="mr-1.5 h-3.5 w-3.5" />
                        Écoute IA en direct
                      </Badge>
                    ) : monitorStatus === "launching" ? (
                      <Badge variant="outline" className="bg-background">
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Lancement de l’appel IA…
                      </Badge>
                    ) : monitorStatus === "dialing" ? (
                      <Badge variant="outline" className="bg-background">
                        <PhoneCall className="mr-1.5 h-3.5 w-3.5" />
                        Téléphone du prospect en sonnerie…
                      </Badge>
                    ) : monitorStatus === "waiting" ? (
                      <Badge variant="outline" className="bg-background">
                        <PhoneCall className="mr-1.5 h-3.5 w-3.5" />
                        Olivia prépare l’appel…
                      </Badge>
                    ) : monitorStatus === "ringing" ? (
                      <Badge variant="outline" className="bg-background">
                        <Headphones className="mr-1.5 h-3.5 w-3.5" />
                        Connexion de l’écoute…
                      </Badge>
                    ) : TERMINAL_MONITOR_STATUSES.has(monitorStatus) ? (
                      <Badge variant="outline" className="bg-background">
                        <PhoneOff className="mr-1.5 h-3.5 w-3.5" />
                        {monitorStatusLabel(monitorStatus)}
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => void startProspectCall()}
                        disabled={!voipRegistered || callState !== "idle"}
                        className="bg-accent text-ink hover:bg-accent/80"
                      >
                        <PhoneCall className="mr-2 h-4 w-4" />
                        {voipRegistered ? "Lancer Olivia + écouter" : "Connexion du poste…"}
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-destructive">
                  {prospectForCall.data?.message || "Prospect indisponible."}
                </p>
              )}
            </div>
          ) : null}

          {activeView === "contacts" ? (
            <DirectoryWorkspace
              contacts={filteredContacts}
              search={search}
              setSearch={setSearch}
              selectedContact={selectedContact}
              setSelectedContact={setSelectedContact}
              onCall={callContact}
              onImport={() => void runImport()}
              importing={importingContacts}
              onAdd={() => setShowContactForm(true)}
              voipRegistered={voipRegistered}
              isInCall={isInCall}
            />
          ) : activeView === "history" ? (
            <HistoryWorkspace calls={rows} />
          ) : activeView === "stats" ? (
            <StatsWorkspace
              totalCalls={rows.length}
              answeredCalls={answeredCalls.length}
              activeCalls={activeCalls.length}
              averageDuration={averageDuration}
              contacts={contactRows.length}
              gatewayReady={gatewayReady}
              voipRegistered={voipRegistered}
            />
          ) : null}

          <div className={activeView === "phone" ? "block" : "hidden"}>
          <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
            <div className="flex h-10 items-center gap-2 bg-accent/15 px-4 text-sm font-semibold">
              <span className={cn("h-2.5 w-2.5 rounded-full", isInCall ? "live-dot bg-accent" : "bg-muted-foreground/40")} />
              <span>
                {isVoicemailMonitor
                  ? voicemailMessageLeft
                    ? "Messagerie · message laissé"
                    : "Messagerie détectée"
                  : isLiveMonitor
                    ? "Écoute IA en direct"
                    : isInCall
                      ? "Appel en cours"
                      : "Poste prêt"}
              </span>
              <span className="ml-auto font-mono">{isInCall ? formatDuration(callSeconds) : "00:00:00"}</span>
            </div>
            <div className="p-3">
              {isInCall ? (
                <ActiveCallPanel
                  callState={callState}
                  remotePhone={remotePhone}
                  callSeconds={callSeconds}
                  muted={muted}
                  onHold={onHold}
                  onAnswer={answerIncoming}
                  onHangup={hangup}
                  onMute={toggleMute}
                  onHoldToggle={toggleHold}
                  onDtmf={sendDtmf}
                  onTransfer={transferCall}
                  monitorOnly={isLiveMonitor}
                  voicemailDetected={isVoicemailMonitor}
                  voicemailMessageLeft={voicemailMessageLeft}
                  monitorMessage={monitorMessage}
                />
              ) : (
                <div className="grid gap-3 xl:grid-cols-[minmax(270px,.85fr)_minmax(300px,1.15fr)]">
                  <DialerPanel
                    number={dialNumber}
                    setNumber={setDialNumber}
                    callingCountryCode={callingCountryCode}
                    setCallingCountryCode={setCallingCountryCode}
                    voipRegistered={voipRegistered}
                    callState={callState}
                    onDigit={sendDtmf}
                    onCall={startOutboundCall}
                  />
                  <div className="min-w-0 border-t border-border pt-3 xl:border-l xl:border-t-0 xl:pl-3 xl:pt-0">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Annuaire</h2>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => void runImport()} disabled={importingContacts} title="Importer depuis la boutique" className="h-8 w-8">
                          <Download className={cn("h-4 w-4", importingContacts && "animate-pulse")} />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setShowContactForm(true)} className="h-8"><Plus className="mr-1 h-3.5 w-3.5" /> Ajouter</Button>
                      </div>
                    </div>
                    <div className="relative mt-3">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un contact…" className="h-9 pl-9" />
                    </div>
                    <div className="mt-3 max-h-[318px] space-y-1 overflow-y-auto pr-1">
                      {filteredContacts.length === 0 ? <EmptyState icon={ContactRound} title="Annuaire vide" body="Ajoutez un contact ou importez votre boutique." /> : filteredContacts.map((contact) => (
                        <div key={contact.id} className={cn("grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-2 transition", selectedContact?.id === contact.id ? "bg-accent/15" : "hover:bg-muted")}>
                          <button type="button" onClick={() => setSelectedContact(contact)} className="grid h-9 w-9 place-items-center rounded-full bg-muted text-xs font-bold">{contact.name.slice(0, 2).toUpperCase()}</button>
                          <button type="button" onClick={() => setSelectedContact(contact)} className="min-w-0 text-left">
                            <p className="truncate text-sm font-semibold">{contact.name}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{contact.company || displayPhone(contact.phone)}</p>
                          </button>
                          <Button variant="ghost" size="icon" disabled={!voipRegistered || isInCall} onClick={() => callContact(contact)} title={`Appeler ${contact.name}`} className="h-8 w-8 text-accent-foreground"><Phone className="h-4 w-4" /></Button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {isInCall && !isLiveMonitor ? (
                <textarea
                  value={callNotes}
                  onChange={(event) => { const value = event.target.value.slice(0, 1000); setCallNotes(value); callNotesRef.current = value; }}
                  placeholder="Notes de l’appel…"
                  className="mt-4 min-h-20 w-full resize-none rounded-md border border-input bg-muted p-3 text-sm outline-none placeholder:text-muted-foreground focus:border-ring"
                />
              ) : null}
            </div>
          </section>

          <section className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <div className="flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Voix de l’agent</h2>{savingVoice ? <RefreshCw className="h-4 w-4 animate-spin" /> : null}</div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {([['femme', 'Olivia', '/agents/olivia.jpg', 'Voix féminine'], ['homme', 'Antoine', '/agents/lucas.jpg', 'Voix masculine']] as const).map(([gender, name, image, detail]) => (
                  <button key={gender} type="button" onClick={() => void updateVoiceGender(gender)} disabled={savingVoice || telephonyConfig.isLoading} className={cn("flex min-w-0 items-center gap-2 rounded-md border p-2 text-left", currentVoiceGender === gender ? "border-accent bg-accent/10" : "border-border")}>
                    <img src={image} alt={name} className="h-10 w-10 shrink-0 rounded-full object-cover" />
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{name}</span><span className="block truncate text-[10px] text-muted-foreground">{detail}</span></span>
                    <span className={cn("ml-auto h-3 w-3 shrink-0 rounded-full border", currentVoiceGender === gender && "border-accent bg-accent")} />
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Audio du poste</h2>
              <div className="mt-3 flex items-center gap-3">
                <span className={cn("grid h-10 w-10 place-items-center rounded-md", microphoneReady ? "bg-accent/20" : "bg-muted")}><Mic className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1"><p className="text-sm font-medium">{microphoneReady ? "Microphone autorisé" : "Microphone à préparer"}</p><p className="truncate text-[11px] text-muted-foreground">{microphoneError || "Casque et navigateur"}</p></div>
                <Button variant="outline" size="sm" onClick={microphoneReady ? releaseMicrophone : () => void prepareMicrophone()}>{microphoneReady ? "Désactiver" : "Tester"}</Button>
              </div>
            </div>
          </section>
          </div>
        </main>

        <aside className="hidden min-h-0 overflow-y-auto border-l border-border bg-background p-3 lg:block">
          {showContactForm ? (
            <section className="rounded-lg border border-border bg-card p-4"><ContactForm value={contactForm} onChange={setContactForm} saving={savingContact} onSave={() => void submitContact()} onCancel={() => setShowContactForm(false)} /></section>
          ) : selectedContact ? (
            <section className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-accent/20 text-sm font-bold">{selectedContact.name.slice(0,2).toUpperCase()}</span><div className="min-w-0"><h2 className="truncate text-sm font-semibold">{selectedContact.name}</h2><p className="truncate text-xs text-muted-foreground">{selectedContact.company || sourceLabel(selectedContact.source)}</p></div></div>
              <div className="mt-4 space-y-2"><DetailRow icon={Phone} label="Téléphone" value={displayPhone(selectedContact.phone)} /><DetailRow icon={Mail} label="E-mail" value={selectedContact.email || "Non renseigné"} /></div>
              <Button onClick={() => callContact(selectedContact)} disabled={!voipRegistered || isInCall} className="mt-3 w-full bg-accent text-accent-foreground hover:bg-accent/80"><Phone className="mr-2 h-4 w-4" /> Appeler</Button>
              {!selectedContact.id.startsWith("history:") ? <Button variant="ghost" onClick={() => void removeContact(selectedContact)} className="mt-1 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Supprimer</Button> : null}
            </section>
          ) : null}

          <section className="mt-3 rounded-lg border border-border bg-card p-3 shadow-sm">
            <div className="flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">File d’attente</h2><span className="flex items-center gap-1 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-accent" /> {activeCalls.length}</span></div>
            <div className="mt-3 space-y-2">
              {activeCalls.length === 0 ? <p className="rounded-md bg-muted px-3 py-4 text-center text-xs text-muted-foreground">Aucun appel en attente</p> : activeCalls.slice(0, 4).map((call) => (
                <div key={call.callSid} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-accent/10 p-2"><span className="grid h-8 w-8 place-items-center rounded-full bg-card"><PhoneIncoming className="h-4 w-4" /></span><div className="min-w-0"><p className="truncate text-xs font-semibold">{displayPhone(call.from)}</p><p className="truncate text-[10px] text-muted-foreground">{call.summary || "Appel entrant · IA"}</p></div><Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" disabled={!voipRegistered || isInCall} onClick={() => void listenLiveInbound()}>Écouter</Button></div>
              ))}
            </div>
          </section>

          <section className="mt-3 rounded-lg border border-border bg-card p-3 shadow-sm">
            <div className="flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Historique</h2><Button asChild variant="link" size="sm" className="h-auto p-0 text-[11px]"><Link to="/dashboard/appels">Voir tout</Link></Button></div>
            <div className="mt-2 divide-y divide-border">
              {recentCalls.length === 0 ? <p className="py-4 text-center text-xs text-muted-foreground">Aucun appel récent</p> : recentCalls.map((call) => (
                <div key={call.callSid} className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2 py-2"><span className="grid h-8 w-8 place-items-center rounded-full bg-muted"><PhoneCall className="h-3.5 w-3.5" /></span><div className="min-w-0"><p className="truncate text-xs font-semibold">{displayPhone(call.direction.startsWith("outbound") ? call.to : call.from)}</p><p className="truncate text-[10px] text-muted-foreground">{new Date(call.startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</p></div><span className="font-mono text-[10px] text-muted-foreground">{formatDuration(call.durationSeconds)}</span></div>
              ))}
            </div>
          </section>

          <section className="mt-3 rounded-lg border border-border bg-card p-3 shadow-sm">
            <div className="flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Système</h2><span className="text-[10px] font-medium text-accent-foreground">{gatewayReady ? "Opérationnel" : "À vérifier"}</span></div>
            <div className="mt-3 grid grid-cols-2 gap-2"><StatusCard icon={Headphones} label="WebRTC" value={voipRegistered ? "Connecté" : "Connexion…"} ok={voipRegistered} /><StatusCard icon={Radio} label="Ligne" value={gatewayReady ? "Connectée" : "À vérifier"} ok={gatewayReady} /></div>
          </section>
        </aside>
      </div>

      {showAudioStudio ? (
        <main className="fixed inset-x-0 bottom-0 top-16 z-30 overflow-y-auto bg-muted p-3 md:p-4 lg:left-[220px] xl:left-[240px]">
          <div className="mx-auto max-w-6xl text-foreground">
            <TelephonySettings
              audioOnly
              audioSection={audioSection}
              onAudioSectionChange={setAudioSection}
            />
          </div>
        </main>
      ) : null}
    </div>
  );
}

function DirectoryWorkspace({
  contacts,
  search,
  setSearch,
  selectedContact,
  setSelectedContact,
  onCall,
  onImport,
  importing,
  onAdd,
  voipRegistered,
  isInCall,
}: {
  contacts: CallCenterContact[];
  search: string;
  setSearch: (value: string) => void;
  selectedContact: CallCenterContact | null;
  setSelectedContact: (contact: CallCenterContact | null) => void;
  onCall: (contact: CallCenterContact) => void;
  onImport: () => void;
  importing: boolean;
  onAdd: () => void;
  voipRegistered: boolean;
  isInCall: boolean;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold">Annuaire</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Retrouvez vos contacts, clients et prospects puis appelez-les directement.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onImport} disabled={importing}>
            <Download className={cn("mr-2 h-4 w-4", importing && "animate-pulse")} />
            Importer
          </Button>
          <Button onClick={onAdd} className="bg-accent text-ink hover:bg-accent/80">
            <Plus className="mr-2 h-4 w-4" />
            Ajouter
          </Button>
        </div>
      </div>

      <div className="relative mt-5">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher un contact, une entreprise ou un numéro…"
          className="h-11 pl-9"
        />
      </div>

      <div className="mt-4 divide-y divide-border rounded-lg border border-border">
        {contacts.length === 0 ? (
          <div className="p-8">
            <EmptyState icon={ContactRound} title="Annuaire vide" body="Ajoutez un contact ou importez votre boutique." />
          </div>
        ) : contacts.map((contact) => (
          <div
            key={contact.id}
            className={cn(
              "grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 transition",
              selectedContact?.id === contact.id ? "bg-accent/10" : "hover:bg-muted/60",
            )}
          >
            <button
              type="button"
              onClick={() => setSelectedContact(contact)}
              className="grid h-10 w-10 place-items-center rounded-full bg-muted text-xs font-bold"
            >
              {contact.name.slice(0, 2).toUpperCase()}
            </button>
            <button type="button" onClick={() => setSelectedContact(contact)} className="min-w-0 text-left">
              <p className="truncate text-sm font-semibold">{contact.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {contact.company || displayPhone(contact.phone)}
              </p>
            </button>
            <Button
              variant="outline"
              size="sm"
              disabled={!voipRegistered || isInCall}
              onClick={() => onCall(contact)}
            >
              <Phone className="mr-2 h-4 w-4" />
              Appeler
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}

function HistoryWorkspace({ calls }: { calls: LiveCall[] }) {
  const [selectedCall, setSelectedCall] = useState<LiveCall | null>(null);

  const selectedRemoteNumber = selectedCall
    ? displayPhone(
        selectedCall.direction?.startsWith("outbound") ? selectedCall.to : selectedCall.from,
      )
    : "—";
  const selectedDirection = selectedCall?.direction?.startsWith("outbound")
    ? "Appel sortant"
    : "Appel entrant";

  return (
    <>
      <section className="rounded-lg border border-border bg-card p-3 shadow-sm">
        <div>
          <h2 className="font-display text-base font-semibold">Historique</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Appels entrants, sortants, durée et dernier statut. Cliquez sur un appel pour ouvrir la
            conversation.
          </p>
        </div>
        <div className="mt-5 divide-y divide-border rounded-lg border border-border">
          {calls.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Aucun appel enregistré.</p>
          ) : calls.map((call) => (
            <button
              key={call.callSid}
              type="button"
              onClick={() => setSelectedCall(call)}
              className="grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 text-left transition hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              aria-label={`Ouvrir la conversation avec ${displayPhone(
                call.direction?.startsWith("outbound") ? call.to : call.from,
              )}`}
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-muted">
                <PhoneCall className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {displayPhone(call.direction?.startsWith("outbound") ? call.to : call.from)}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {new Date(call.startedAt).toLocaleString("fr-FR")} · {call.status}
                  {call.transcript.length > 0 ? ` · ${call.transcript.length} messages` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-muted-foreground">
                  {formatDuration(call.durationSeconds)}
                </span>
                <History className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
            </button>
          ))}
        </div>
      </section>

      <Dialog
        open={Boolean(selectedCall)}
        onOpenChange={(open) => {
          if (!open) setSelectedCall(null);
        }}
      >
        <DialogContent className="max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-hidden p-0 sm:rounded-2xl">
          {selectedCall ? (
            <div className="flex max-h-[88dvh] min-h-0 flex-col">
              <DialogHeader className="shrink-0 border-b border-border px-5 py-4 pr-12">
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span>{selectedRemoteNumber}</span>
                  <Badge variant={selectedCall.status === "termine" ? "neutral" : "outline"}>
                    {selectedCall.status}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  {selectedDirection} · {new Date(selectedCall.startedAt).toLocaleString("fr-FR")} ·{" "}
                  {formatDuration(selectedCall.durationSeconds)}
                </DialogDescription>
              </DialogHeader>

              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl border border-border bg-muted/45 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Sens
                    </p>
                    <p className="mt-1 text-sm font-semibold">{selectedDirection}</p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/45 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Durée
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold">
                      {formatDuration(selectedCall.durationSeconds)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/45 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Statut
                    </p>
                    <p className="mt-1 text-sm font-semibold">{selectedCall.status}</p>
                  </div>
                </div>

                {selectedCall.summary ? (
                  <section className="mt-4 rounded-xl border border-border bg-card p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Résumé de l’appel
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                      {selectedCall.summary}
                    </p>
                  </section>
                ) : null}

                {selectedCall.voicemail ? (
                  <section className="mt-4 rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center gap-2">
                      <Inbox className="h-4 w-4 text-muted-foreground" />
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Message vocal
                      </p>
                    </div>
                    <audio
                      controls
                      preload="metadata"
                      src={selectedCall.voicemail.url}
                      className="mt-3 w-full"
                    />
                    <p className="mt-2 text-xs text-muted-foreground">
                      Durée : {formatDuration(selectedCall.voicemail.durationSeconds)}
                    </p>
                  </section>
                ) : null}

                <section className="mt-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-semibold">Conversation</h3>
                      <p className="text-xs text-muted-foreground">
                        Historique complet des messages enregistrés pendant cet appel.
                      </p>
                    </div>
                    {selectedCall.transcript.length > 0 ? (
                      <Badge variant="outline">
                        {selectedCall.transcript.length} message
                        {selectedCall.transcript.length > 1 ? "s" : ""}
                      </Badge>
                    ) : null}
                  </div>

                  {selectedCall.transcript.length === 0 ? (
                    <div className="mt-3 rounded-xl border border-dashed border-border bg-muted/35 px-4 py-8 text-center">
                      <MessageSquareText className="mx-auto h-6 w-6 text-muted-foreground" />
                      <p className="mt-2 text-sm font-medium">Aucune transcription disponible</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Les appels opérateur très courts ou sans conversation IA peuvent ne pas avoir
                        de transcription.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {selectedCall.transcript.map((message, index) => {
                        const assistant =
                          message.role === "assistant" ||
                          message.role === "agent" ||
                          message.role === "ai";
                        return (
                          <div
                            key={`${message.createdAt}-${index}`}
                            className={cn(
                              "flex",
                              assistant ? "justify-start" : "justify-end",
                            )}
                          >
                            <div
                              className={cn(
                                "max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm",
                                assistant
                                  ? "rounded-bl-md bg-muted text-foreground"
                                  : "rounded-br-md bg-slate-950 text-white",
                              )}
                            >
                              <div
                                className={cn(
                                  "mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide",
                                  assistant ? "text-muted-foreground" : "text-white/60",
                                )}
                              >
                                <span>{assistant ? "Agent IA" : "Client"}</span>
                                <span>
                                  {new Date(message.createdAt).toLocaleTimeString("fr-FR", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    second: "2-digit",
                                  })}
                                </span>
                              </div>
                              <p className="whitespace-pre-wrap leading-6">{message.content}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function StatsWorkspace({
  totalCalls,
  answeredCalls,
  activeCalls,
  averageDuration,
  contacts,
  gatewayReady,
  voipRegistered,
}: {
  totalCalls: number;
  answeredCalls: number;
  activeCalls: number;
  averageDuration: number;
  contacts: number;
  gatewayReady: boolean;
  voipRegistered: boolean;
}) {
  const answerRate = totalCalls > 0 ? Math.round((answeredCalls / totalCalls) * 100) : 0;
  const cards = [
    ["Appels", totalCalls, "Total enregistré"],
    ["Décrochés", answeredCalls, `${answerRate}% de réponse`],
    ["En attente", activeCalls, "Appels actifs"],
    ["Temps moyen", formatDuration(averageDuration), "Par appel décroché"],
    ["Contacts", contacts, "Dans l’annuaire"],
    ["Téléphonie", gatewayReady && voipRegistered ? "OK" : "À vérifier", gatewayReady ? "Passerelle AlloClient connectée" : "Connexion à contrôler"],
  ] as const;

  return (
    <section>
      <div className="mb-4">
        <h2 className="font-display text-base font-semibold">Statistiques</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Vue rapide de l’activité opérateur et de l’état téléphonique.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value, detail]) => (
          <div key={label} className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
            <p className="mt-3 font-display text-3xl font-bold">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function DialerPanel({
  number,
  setNumber,
  callingCountryCode,
  setCallingCountryCode,
  voipRegistered,
  callState,
  onDigit,
  onCall,
}: {
  number: string;
  setNumber: (value: string) => void;
  callingCountryCode: CallingCountryCode;
  setCallingCountryCode: (value: CallingCountryCode) => void;
  voipRegistered: boolean;
  callState: CallState;
  onDigit: (digit: string) => void;
  onCall: () => void;
}) {
  const callingCountry =
    CALLING_COUNTRIES.find((country) => country.code === callingCountryCode) ??
    CALLING_COUNTRIES[0];

  const digits = [
    ["1", ""],
    ["2", "ABC"],
    ["3", "DEF"],
    ["4", "GHI"],
    ["5", "JKL"],
    ["6", "MNO"],
    ["7", "PQRS"],
    ["8", "TUV"],
    ["9", "WXYZ"],
    ["*", ""],
    ["0", "+"],
    ["#", ""],
  ] as const;

  return (
    <div className="mx-auto max-w-sm">
      {!voipRegistered ? (
        <p className="mb-2 rounded-md bg-muted px-2.5 py-1.5 text-[11px] text-muted-foreground">
          Passez en Disponible et attendez la connexion du poste VoIP.
        </p>
      ) : null}

      <div className="rounded-lg border border-border bg-card p-1.5">
        <div className="flex gap-1.5">
          <label className="relative shrink-0">
            <span className="sr-only">Pays et indicatif</span>
            <select
              value={callingCountryCode}
              onChange={(event) =>
                setCallingCountryCode(event.target.value as CallingCountryCode)
              }
              disabled={callState !== "idle"}
              className="h-10 min-w-[104px] appearance-none rounded-md border border-border bg-muted pl-2.5 pr-7 text-xs font-semibold text-foreground outline-none transition hover:bg-secondary focus:border-ink disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Pays et indicatif téléphonique"
            >
              {CALLING_COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.flag} {country.callingCode} · {country.name}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
              ▾
            </span>
          </label>

          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
              {callingCountry.callingCode}
            </span>
            <Input
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onCall();
              }}
              placeholder={callingCountry.example}
              className="h-10 border-input bg-background pl-11 pr-9 text-center text-sm font-semibold tracking-wide text-foreground"
            />
            {number ? (
              <button
                type="button"
                onClick={() => setNumber(number.slice(0, -1))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Effacer"
              >
                <Delete className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
        <p className="mt-1 px-1 text-right text-[10px] text-muted-foreground">
          {normalizePhone(number, callingCountry.callingCode) || "—"}
        </p>
      </div>

      <div className="mx-auto mt-2 grid max-w-[260px] grid-cols-3 gap-1.5">
        {digits.map(([digit, letters]) => (
          <button
            key={digit}
            type="button"
            onClick={() => onDigit(digit)}
            className="flex h-10 flex-col items-center justify-center rounded-md border border-border bg-muted text-sm font-semibold leading-none transition hover:bg-secondary"
          >
            {digit}
            {letters ? <span className="mt-0.5 text-[7px] tracking-[0.14em] text-muted-foreground">{letters}</span> : null}
          </button>
        ))}
      </div>

      <Button
        onClick={onCall}
        disabled={!voipRegistered || !number.trim() || callState !== "idle"}
        className="mx-auto mt-2.5 flex h-10 w-full max-w-[260px] rounded-md bg-accent text-sm font-bold text-ink hover:bg-accent/80"
      >
        <PhoneCall className="mr-2 h-4 w-4" />
        Appeler
      </Button>
    </div>
  );
}

function ActiveCallPanel({
  callState,
  remotePhone,
  callSeconds,
  muted,
  onHold,
  onAnswer,
  onHangup,
  onMute,
  onHoldToggle,
  onDtmf,
  onTransfer,
  monitorOnly = false,
  voicemailDetected = false,
  voicemailMessageLeft = false,
  monitorMessage = "",
}: {
  callState: CallState;
  remotePhone: string;
  callSeconds: number;
  muted: boolean;
  onHold: boolean;
  onAnswer: () => void;
  onHangup: () => void;
  onMute: () => void;
  onHoldToggle: () => void;
  onDtmf: (digit: string) => void;
  onTransfer: (target: string) => void;
  monitorOnly?: boolean;
  voicemailDetected?: boolean;
  voicemailMessageLeft?: boolean;
  monitorMessage?: string;
}) {
  const [transferTarget, setTransferTarget] = useState("");
  return (
    <div className="text-center">
      <span
        className={cn(
          "mx-auto grid h-24 w-24 place-items-center rounded-full ring-8",
          callState === "connected"
            ? "bg-accent/35 text-ink ring-accent/15"
            : "bg-amber-100 text-amber-700 ring-amber-100",
        )}
      >
        <UserRound className="h-10 w-10" />
      </span>
      <Badge className="mt-5 rounded-full border border-border bg-secondary text-foreground hover:bg-secondary">
        {voicemailDetected
          ? "MESSAGERIE DÉTECTÉE"
          : monitorOnly
            ? "ÉCOUTE IA EN DIRECT"
            : callState === "incoming"
            ? "APPEL ENTRANT"
            : callState === "ringing"
              ? "SONNERIE…"
              : "EN LIGNE"}
      </Badge>
      <h2 className="mt-4 font-display text-3xl font-bold tracking-tight">
        {displayPhone(remotePhone)}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {callState === "connected" ? formatDuration(callSeconds) : "Connexion en cours"}
      </p>

      {monitorOnly ? (
        <div className="mx-auto mt-7 max-w-md">
          <div
            className={cn(
              "rounded-2xl border p-4 text-left",
              voicemailDetected
                ? "border-amber-300 bg-amber-50"
                : "border-accent/40 bg-accent/10",
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "grid h-10 w-10 place-items-center rounded-full",
                  voicemailDetected ? "bg-amber-200 text-amber-900" : "bg-accent text-ink",
                )}
              >
                {voicemailDetected ? (
                  <MessageSquareText className="h-5 w-5" />
                ) : (
                  <Headphones className="h-5 w-5" />
                )}
              </span>
              <div>
                <p className="text-sm font-semibold">
                  {voicemailDetected
                    ? voicemailMessageLeft
                      ? "Message de prospection laissé"
                      : "Olivia laisse un message"
                    : "Olivia gère la conversation"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {voicemailDetected
                    ? monitorMessage ||
                      "La boîte vocale du prospect a été détectée. Olivia laisse un message commercial adapté puis termine l’appel."
                    : "Vous entendez Olivia et le prospect en temps réel. Votre voix n’est pas injectée dans l’appel."}
                </p>
              </div>
            </div>
          </div>
          <Button
            onClick={onHangup}
            variant="outline"
            className="mt-5 h-11 rounded-xl"
          >
            <PhoneOff className="mr-2 h-4 w-4" />
            Quitter l’écoute
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            L’appel IA continue même si vous quittez l’écoute.
          </p>
        </div>
      ) : callState === "incoming" ? (
        <div className="mt-8 flex justify-center gap-3">
          <Button
            onClick={onAnswer}
            className="h-14 rounded-2xl bg-accent px-8 font-bold text-ink hover:bg-accent/80"
          >
            <Phone className="mr-2 h-5 w-5" />
            Décrocher
          </Button>
          <Button
            onClick={onHangup}
            className="h-14 rounded-2xl bg-rose-500 px-8 font-bold text-white hover:bg-rose-400"
          >
            <PhoneOff className="mr-2 h-5 w-5" />
            Refuser
          </Button>
        </div>
      ) : (
        <>
          <div className="mx-auto mt-8 grid max-w-sm grid-cols-3 gap-3">
            <CallAction
              icon={muted ? MicOff : Mic}
              label={muted ? "Réactiver" : "Muet"}
              active={muted}
              onClick={onMute}
            />
            <CallAction
              icon={onHold ? Play : Pause}
              label={onHold ? "Reprendre" : "Attente"}
              active={onHold}
              onClick={onHoldToggle}
            />
            <CallAction icon={Volume2} label="Audio" />
          </div>

          {callState === "connected" ? (
            <>
              <div className="mx-auto mt-5 grid max-w-xs grid-cols-6 gap-1.5">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => onDtmf(digit)}
                  className="h-9 rounded-lg border border-border bg-muted text-xs font-semibold hover:bg-secondary"
                >
                  {digit}
                </button>
              ))}
              </div>
              <div className="mx-auto mt-4 flex max-w-sm gap-2">
                <Input
                  value={transferTarget}
                  onChange={(event) => setTransferTarget(event.target.value)}
                  placeholder="Numéro à transférer"
                  className="h-10 border-border bg-muted text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={!transferTarget.trim()}
                  onClick={() => onTransfer(transferTarget)}
                  className="h-10 shrink-0 rounded-xl border-border bg-muted text-foreground hover:bg-secondary"
                >
                  <PhoneForwarded className="mr-1.5 h-4 w-4" />
                  Transférer
                </Button>
              </div>
            </>
          ) : null}

          <Button
            onClick={onHangup}
            className="mt-7 h-14 rounded-full bg-rose-500 px-10 font-bold text-white hover:bg-rose-400"
          >
            <PhoneOff className="mr-2 h-5 w-5" />
            Raccrocher
          </Button>
        </>
      )}
    </div>
  );
}

function ContactForm({
  value,
  onChange,
  saving,
  onSave,
  onCancel,
}: {
  value: { name: string; company: string; phone: string; email: string; notes: string };
  onChange: (value: { name: string; company: string; phone: string; email: string; notes: string }) => void;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-semibold">Nouveau contact</p>
        <button type="button" onClick={onCancel} className="text-xs text-muted-foreground hover:text-foreground">
          Annuler
        </button>
      </div>
      <div className="mt-4 space-y-3">
        <Input
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
          placeholder="Nom *"
          className="border-border bg-muted"
        />
        <Input
          value={value.company}
          onChange={(event) => onChange({ ...value, company: event.target.value })}
          placeholder="Entreprise"
          className="border-border bg-muted"
        />
        <Input
          value={value.phone}
          onChange={(event) => onChange({ ...value, phone: event.target.value })}
          placeholder="Téléphone *"
          className="border-border bg-muted"
        />
        <Input
          value={value.email}
          onChange={(event) => onChange({ ...value, email: event.target.value })}
          placeholder="E-mail"
          className="border-border bg-muted"
        />
        <textarea
          value={value.notes}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          placeholder="Notes"
          className="min-h-28 w-full resize-none rounded-xl border border-border bg-muted p-3 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <Button
        onClick={onSave}
        disabled={saving}
        className="mt-4 w-full rounded-xl bg-accent font-semibold text-ink hover:bg-accent/80"
      >
        {saving ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
        Enregistrer
      </Button>
    </div>
  );
}

function StatusCard({
  icon: Icon,
  label,
  value,
  ok,
}: {
  icon: typeof Headset;
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-muted px-2 py-1.5">
      <span
        className={cn(
          "grid h-7 w-7 shrink-0 place-items-center rounded-md",
          ok ? "bg-accent/35 text-ink" : "bg-card text-muted-foreground",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-xs font-semibold">{value}</p>
      </div>
    </div>
  );
}

function CallAction({
  icon: Icon,
  label,
  active = false,
  onClick,
}: {
  icon: typeof Mic;
  label: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-2 py-3 text-xs font-medium transition",
        active
          ? "border-accent bg-accent/25 text-ink"
          : "border-border bg-card text-foreground hover:bg-secondary",
      )}
    >
      <Icon className="h-5 w-5" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Phone;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof History;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/50 p-5 text-center">
      <Icon className="mx-auto h-5 w-5 text-muted-foreground" />
      <p className="mt-2 text-sm font-semibold text-muted-foreground">{title}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{body}</p>
    </div>
  );
}

function AiReceptionToggle() {
  const fetchAi = useServerFn(getAiReception);
  const saveAi = useServerFn(setAiReception);
  const { data, refetch } = useQuery({
    queryKey: ["ai-reception"],
    queryFn: () => fetchAi(),
  });
  const [saving, setSaving] = useState(false);
  const enabled = data?.enabled ?? true;

  const toggle = async () => {
    setSaving(true);
    try {
      await saveAi({ data: { enabled: !enabled } });
      await refetch();
      toast.success(
        !enabled
          ? "Standard IA activé : l'IA répond aux appels."
          : "Standard IA désactivé : les appels sonnent sur votre poste.",
      );
    } catch {
      toast.error("Réglage non enregistré, réessayez.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-border bg-muted px-2 py-1.5">
      <span
        className="truncate text-xs font-semibold"
        title={
          enabled
            ? "L'IA décroche et répond aux appels."
            : "Un conseiller répond ici ; l'IA reprend si personne ne décroche."
        }
      >
        Standard IA
      </span>
      <Switch
        checked={enabled}
        aria-label="Activer le standard IA"
        disabled={saving || !data}
        onCheckedChange={toggle}
        className="focus-visible:ring-offset-1"
      />
    </div>
  );
}
