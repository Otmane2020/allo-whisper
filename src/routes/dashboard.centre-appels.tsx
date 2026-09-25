import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookUser,
  Building2,
  CircleDot,
  Clock3,
  ContactRound,
  Delete,
  Download,
  Headphones,
  Headset,
  History,
  Mail,
  Music,
  Mic,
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
  Trash2,
  UserRound,
  UsersRound,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { TelephonySettings } from "@/components/dashboard/telephony-settings";
import { LogoMark } from "@/components/logo-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  deleteCallCenterContact,
  getOperatorSipConfig,
  importCallCenterContactsFromStores,
  listCallCenterContacts,
  prepareOperatorHoldAudio,
  recordOperatorCallEvent,
  saveCallCenterContact,
  type CallCenterContact,
} from "@/lib/call-center.functions";
import { listLiveCalls } from "@/lib/calls.functions";
import { getGatewayStatus } from "@/lib/gateway.functions";
import {
  getLineActivationState,
  getTelephonyConfig,
  saveTelephonyConfig,
} from "@/lib/telephony.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/centre-appels")({
  head: () => ({
    meta: [
      { title: "Centre d’appels — AlloClient" },
      {
        name: "description",
        content:
          "Softphone opérateur AlloClient : appels WebRTC, annuaire, historique et clients e-commerce.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CallCenterPage,
});

type OperatorStatus = "available" | "busy" | "away";
type CallState = "idle" | "incoming" | "ringing" | "connected" | "failed";
type LeftView = "contacts" | "history";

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

function toSipDialString(value: string, callingCode = "+33") {
  const phone = normalizePhone(value, callingCode);
  if (!phone) return "";
  // OVH accepte les numéros français au format national et les autres au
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

  const [operatorStatus, setOperatorStatus] = useState<OperatorStatus>("available");
  const [leftView, setLeftView] = useState<LeftView>("contacts");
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
  const [savingVoice, setSavingVoice] = useState(false);

  const testStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const uaRef = useRef<any>(null);
  const sessionRef = useRef<any>(null);
  const callNotesRef = useRef("");
  const holdAudioSyncedRef = useRef(false);
  const sessionMetaRef = useRef<{
    callSid: string;
    direction: "inbound_operator" | "outbound_operator";
    remotePhone: string;
    answeredAt: number | null;
    finalized: boolean;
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
      const durationSeconds = meta.answeredAt
        ? Math.max(0, Math.round((Date.now() - meta.answeredAt) / 1000))
        : 0;
      await recordCall({
        data: {
          callSid: meta.callSid,
          direction: meta.direction,
          remotePhone: meta.remotePhone,
          event,
          durationSeconds,
          summary:
            callNotesRef.current.trim() ||
            (event === "ended"
              ? "Appel opérateur navigateur terminé"
              : `Appel opérateur non connecté${cause ? ` · ${cause}` : ""}`),
        },
      }).catch(() => null);
      sessionRef.current = null;
      sessionMetaRef.current = null;
      setCallState(event === "failed" ? "failed" : "idle");
      setRemotePhone("");
      setMuted(false);
      setOnHold(false);
      setCallNotes("");
      callNotesRef.current = "";
      setCallSeconds(0);
      window.setTimeout(() => {
        setCallState((value) => (value === "failed" ? "idle" : value));
      }, 2500);
      void callsRefetchRef.current();
    },
    [recordCall],
  );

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
      const normalizedRemote = normalizePhone(String(rawRemote)) || String(rawRemote);
      const callSid = `operator:${crypto.randomUUID()}`;
      const direction = inbound ? "inbound_operator" : "outbound_operator";

      sessionRef.current = session;
      sessionMetaRef.current = {
        callSid,
        direction,
        remotePhone: normalizedRemote,
        answeredAt: null,
        finalized: false,
      };
      setRemotePhone(normalizedRemote);
      setCallState(inbound ? "incoming" : "ringing");
      setCallNotes("");
      callNotesRef.current = "";
      setCallSeconds(0);

      void recordCall({
        data: {
          callSid,
          direction,
          remotePhone: normalizedRemote,
          event: "ringing",
          durationSeconds: 0,
          summary: inbound ? "Appel entrant vers opérateur navigateur" : "Appel sortant opérateur navigateur",
        },
      }).catch(() => null);

      const attachRemoteTrack = () => {
        const connection = session.connection;
        if (!connection || connection.__alloclientTrackAttached) return;
        connection.__alloclientTrackAttached = true;
        connection.addEventListener("track", (event: RTCTrackEvent) => {
          const stream = event.streams?.[0];
          if (!stream || !remoteAudioRef.current) return;
          remoteAudioRef.current.srcObject = stream;
          void remoteAudioRef.current.play().catch(() => null);
        });
      };

      attachRemoteTrack();
      session.on?.("peerconnection", attachRemoteTrack);
      session.on?.("accepted", () => {
        const meta = sessionMetaRef.current;
        if (!meta || meta.callSid !== callSid || meta.answeredAt) return;
        meta.answeredAt = Date.now();
        setCallState("connected");
        void recordCall({
          data: {
            callSid,
            direction,
            remotePhone: normalizedRemote,
            event: "answered",
            durationSeconds: 0,
          },
        }).catch(() => null);
      });
      session.on?.("confirmed", () => {
        const meta = sessionMetaRef.current;
        if (!meta || meta.callSid !== callSid) return;
        if (!meta.answeredAt) meta.answeredAt = Date.now();
        setCallState("connected");
      });
      session.on?.("ended", () => void finalizeSession("ended"));
      session.on?.("failed", (event: any) =>
        void finalizeSession("failed", String(event?.cause ?? "")),
      );
    },
    [finalizeSession, recordCall],
  );

  const sipReady = Boolean(sipConfig.data?.ok && sipConfig.data?.ready);
  const sipWssUrl = sipConfig.data?.wssUrl ?? "";
  const sipDomain = sipConfig.data?.sipDomain ?? "";
  const sipUsername = sipConfig.data?.username ?? "";
  const sipPassword = sipConfig.data?.password ?? "";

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

  return (
    <div className="fixed inset-0 z-[80] flex min-h-dvh flex-col overflow-hidden bg-background text-foreground">
      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-border bg-background/95 px-4 shadow-[0_8px_30px_rgba(20,32,27,0.04)] backdrop-blur md:px-6">
        <Link
          to="/dashboard"
          className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          aria-label="Retour au tableau de bord"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="flex min-w-0 items-center gap-3">
          <LogoMark className="h-10 w-10 shrink-0" />
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-semibold md:text-lg">
              Centre d’appels
            </h1>
            <p className="truncate text-[11px] text-muted-foreground md:text-xs">
              Poste opérateur AlloClient · {lineNumber}
            </p>
          </div>
        </div>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Badge
            className={cn(
              "rounded-full border px-3 py-1 font-medium",
              voipRegistered
                ? "border-accent/60 bg-accent/30 text-foreground"
                : gatewayReady
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-rose-200 bg-rose-50 text-rose-700",
            )}
          >
            <CircleDot className="mr-1.5 h-3 w-3" />
            {voipRegistered
              ? "Poste VoIP connecté"
              : gatewayReady
                ? "Téléphonie OK · WebRTC en connexion"
                : "Passerelle à vérifier"}
          </Badge>

          <div className="flex rounded-xl border border-border bg-card p-1 shadow-sm">
            {([
              ["available", "Disponible"],
              ["busy", "Occupé"],
              ["away", "Absent"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                disabled={isInCall}
                onClick={() => setOperatorStatus(value)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-40",
                  operatorStatus === value
                    ? value === "available"
                      ? "bg-accent text-ink"
                      : value === "busy"
                        ? "bg-rose-400 text-ink"
                        : "bg-amber-300 text-ink"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            onClick={() => setShowAudioStudio(true)}
            className="hidden rounded-xl px-3 text-foreground hover:bg-secondary sm:flex"
            title="Message d'accueil, sonnerie et musique d'attente"
          >
            <Music className="mr-2 h-4 w-4" />
            Accueil & attente
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void sipConfig.refetch()}
            className="rounded-xl text-foreground hover:bg-secondary"
            title="Actualiser la connexion"
          >
            <Settings2 className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)_360px]">
        <aside className="hidden min-h-0 flex-col border-r border-border bg-card xl:flex">
          <div className="border-b border-border p-4">
            <div className="grid grid-cols-2 rounded-xl border border-border bg-muted p-1">
              <button
                type="button"
                onClick={() => setLeftView("contacts")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold",
                  leftView === "contacts" ? "bg-accent text-ink shadow-sm" : "text-muted-foreground",
                )}
              >
                <BookUser className="h-3.5 w-3.5" />
                Annuaire
              </button>
              <button
                type="button"
                onClick={() => setLeftView("history")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold",
                  leftView === "history" ? "bg-accent text-ink shadow-sm" : "text-muted-foreground",
                )}
              >
                <History className="h-3.5 w-3.5" />
                Historique
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nom, société, téléphone…"
                className="h-10 border-border bg-background pl-9 text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {leftView === "contacts" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  onClick={() => setShowContactForm(true)}
                  className="rounded-xl bg-accent font-semibold text-ink hover:bg-accent/80"
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Ajouter
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={importingContacts}
                  onClick={() => void runImport()}
                  className="rounded-xl border-border bg-background text-foreground hover:bg-secondary"
                >
                  {importingContacts ? (
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  E-commerce
                </Button>
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {leftView === "contacts" ? (
              <div className="space-y-2">
                {contacts.data?.message ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    {contacts.data.message}
                  </div>
                ) : null}
                {filteredContacts.length === 0 ? (
                  <EmptyState
                    icon={ContactRound}
                    title="Annuaire vide"
                    body="Ajoutez un contact ou importez les clients de votre boutique."
                  />
                ) : (
                  filteredContacts.map((contact) => (
                    <article
                      key={contact.id}
                      onClick={() => setSelectedContact(contact)}
                      className={cn(
                        "cursor-pointer rounded-2xl border p-3 transition",
                        selectedContact?.id === contact.id
                          ? "border-accent bg-accent/20 shadow-sm"
                          : "border-border bg-background hover:bg-secondary/70",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                          <UserRound className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{contact.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {contact.company || displayPhone(contact.phone)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            callContact(contact);
                          }}
                          disabled={!voipRegistered || isInCall}
                          className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-ink transition hover:bg-accent/80 disabled:opacity-30"
                          title="Appeler"
                        >
                          <Phone className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>{displayPhone(contact.phone)}</span>
                        <span>{sourceLabel(contact.source)}</span>
                      </div>
                    </article>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredHistory.length === 0 ? (
                  <EmptyState icon={History} title="Aucun appel" body="Les appels apparaîtront ici." />
                ) : (
                  filteredHistory.map((call) => {
                    const isLive = call.status !== "termine" && call.status !== "echec";
                    return (
                      <article
                        key={call.callSid}
                        className="rounded-2xl border border-border bg-background p-3 shadow-[0_8px_24px_rgba(20,32,27,0.03)]"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "grid h-9 w-9 place-items-center rounded-xl",
                              isLive
                                ? "bg-accent/35 text-ink"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {call.direction.startsWith("outbound") ? (
                              <PhoneCall className="h-4 w-4" />
                            ) : (
                              <PhoneIncoming className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {call.direction.startsWith("outbound")
                                ? displayPhone(call.to)
                                : displayPhone(call.from)}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {call.summary || call.status}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
                          <Clock3 className="h-3 w-3" />
                          {new Date(call.startedAt).toLocaleString("fr-FR", {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          <span>·</span>
                          {formatDuration(call.durationSeconds)}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </aside>

        <main className="min-h-0 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(210,255,63,0.17),transparent_34%),linear-gradient(to_bottom,#FAF8F2,#F3F1E8)]">
          <div className="mx-auto flex min-h-full max-w-5xl flex-col px-4 py-5 md:px-8 md:py-8">
            <section className="grid gap-3 md:grid-cols-3">
              <StatusCard
                icon={Headphones}
                label="Poste navigateur"
                value={
                  voipRegistered
                    ? "SIP enregistré"
                    : lineActivation.isLoading || sipConfig.isLoading
                      ? "Vérification…"
                      : !lineActivation.data?.lineReady
                        ? "Ligne non attribuée"
                        : sipConfig.data?.ready
                          ? "Connexion WebRTC…"
                          : "WebRTC à vérifier"
                }
                ok={voipRegistered}
              />
              <StatusCard
                icon={Radio}
                label="Ligne téléphonique"
                value={gatewayReady ? "OVH connectée" : "Connexion à vérifier"}
                ok={gatewayReady}
              />
              <StatusCard
                icon={UsersRound}
                label="Annuaire"
                value={`${contactRows.length} contact${contactRows.length > 1 ? "s" : ""}`}
                ok={contactRows.length > 0}
              />
            </section>

            {!lineActivation.isLoading && !lineActivation.data?.lineReady ? (
              <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">Le serveur WebRTC est prêt, mais ce compte n'a pas encore de ligne attribuée.</p>
                  <p className="mt-1 text-xs text-amber-700">
                    Une ligne doit être rattachée au compte avant de fournir les identifiants SIP du poste navigateur.
                  </p>
                </div>
                <Button asChild variant="outline" className="shrink-0 border-amber-200 bg-white text-amber-900 hover:bg-amber-100">
                  <Link to="/dashboard/telephone">Configurer la ligne</Link>
                </Button>
              </div>
            ) : voipError || sipConfig.data?.message ? (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {voipError || sipConfig.data?.message}
              </div>
            ) : null}

            <section className="flex flex-1 items-center justify-center py-6 md:py-8">
              <div className="w-full max-w-3xl rounded-[32px] border border-border bg-card p-5 shadow-[0_26px_70px_rgba(20,32,27,0.10)] md:p-8">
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
                  />
                ) : (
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
                )}

                {isInCall ? (
                  <div className="mt-6 rounded-2xl border border-border bg-muted p-4 text-left">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold">Notes de l’appel</p>
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        enregistrées dans l’historique
                      </span>
                    </div>
                    <textarea
                      value={callNotes}
                      onChange={(event) => {
                        const value = event.target.value.slice(0, 1000);
                        setCallNotes(value);
                        callNotesRef.current = value;
                      }}
                      placeholder="Demande du client, décision, action à suivre…"
                      className="mt-3 min-h-24 w-full resize-none rounded-xl border border-input bg-card p-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ink"
                    />
                  </div>
                ) : null}

                <div className="mt-7 rounded-2xl border border-border bg-muted p-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className={cn(
                          "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                          microphoneReady
                            ? "bg-accent/35 text-ink"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <Mic className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {microphoneReady ? "Microphone autorisé" : "Préparer le casque"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {microphoneError ||
                            (microphoneReady
                              ? audioDevices.find((device) => device.deviceId === selectedDeviceId)
                                  ?.label || "Périphérique audio prêt"
                              : "Le navigateur demandera aussi l'autorisation au premier appel.")}
                        </p>
                      </div>
                    </div>

                    {microphoneReady && audioDevices.length > 0 ? (
                      <select
                        value={selectedDeviceId}
                        onChange={(event) => setSelectedDeviceId(event.target.value)}
                        className="h-10 max-w-full rounded-xl border border-input bg-card px-3 text-xs text-foreground outline-none"
                      >
                        {audioDevices.map((device, index) => (
                          <option key={device.deviceId} value={device.deviceId}>
                            {device.label || `Microphone ${index + 1}`}
                          </option>
                        ))}
                      </select>
                    ) : null}

                    <Button
                      variant="outline"
                      onClick={microphoneReady ? releaseMicrophone : () => void prepareMicrophone()}
                      className="h-10 rounded-xl border-border bg-card text-foreground hover:bg-secondary"
                    >
                      {microphoneReady ? "Désactiver" : "Tester le micro"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-4 w-full max-w-3xl rounded-[28px] border border-border bg-card p-4 shadow-[0_18px_50px_rgba(20,32,27,0.07)] md:p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-semibold text-foreground">
                      Choix de la voix de l’agent
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Le portrait et la voix utilisés par AlloClient restent synchronisés.
                    </p>
                  </div>
                  {savingVoice ? (
                    <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={currentVoiceGender === "femme"}
                    disabled={savingVoice || telephonyConfig.isLoading}
                    onClick={() => void updateVoiceGender("femme")}
                    className={cn(
                      "flex items-center gap-4 rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60",
                      currentVoiceGender === "femme"
                        ? "border-accent bg-accent/20 shadow-sm"
                        : "border-border bg-background hover:bg-secondary/70",
                    )}
                  >
                    <img
                      src="/agents/olivia.jpg"
                      alt="Olivia"
                      className="h-16 w-16 shrink-0 rounded-full object-cover ring-4 ring-background"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-base font-semibold text-foreground">Olivia</p>
                      <p className="text-xs text-muted-foreground">Voix féminine française</p>
                    </div>
                    <span
                      className={cn(
                        "grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                        currentVoiceGender === "femme"
                          ? "border-accent bg-accent"
                          : "border-border bg-card",
                      )}
                    >
                      {currentVoiceGender === "femme" ? (
                        <span className="h-2 w-2 rounded-full bg-ink" />
                      ) : null}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={currentVoiceGender === "homme"}
                    disabled={savingVoice || telephonyConfig.isLoading}
                    onClick={() => void updateVoiceGender("homme")}
                    className={cn(
                      "flex items-center gap-4 rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60",
                      currentVoiceGender === "homme"
                        ? "border-accent bg-accent/20 shadow-sm"
                        : "border-border bg-background hover:bg-secondary/70",
                    )}
                  >
                    <img
                      src="/agents/lucas.jpg"
                      alt="Antoine"
                      className="h-16 w-16 shrink-0 rounded-full object-cover ring-4 ring-background"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-base font-semibold text-foreground">Antoine</p>
                      <p className="text-xs text-muted-foreground">Voix masculine française</p>
                    </div>
                    <span
                      className={cn(
                        "grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                        currentVoiceGender === "homme"
                          ? "border-accent bg-accent"
                          : "border-border bg-card",
                      )}
                    >
                      {currentVoiceGender === "homme" ? (
                        <span className="h-2 w-2 rounded-full bg-ink" />
                      ) : null}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </main>

        <aside className="hidden min-h-0 flex-col border-l border-border bg-card xl:flex">
          <div className="border-b border-border p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Fiche contact
            </p>
            {selectedContact ? (
              <div className="mt-4 flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent/35 text-ink">
                  <UserRound className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{selectedContact.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {selectedContact.company || sourceLabel(selectedContact.source)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Sélectionnez un contact dans l’annuaire.
              </p>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {showContactForm ? (
              <ContactForm
                value={contactForm}
                onChange={setContactForm}
                saving={savingContact}
                onSave={() => void submitContact()}
                onCancel={() => setShowContactForm(false)}
              />
            ) : selectedContact ? (
              <div>
                <div className="space-y-3">
                  <DetailRow icon={Phone} label="Téléphone" value={displayPhone(selectedContact.phone)} />
                  <DetailRow
                    icon={Mail}
                    label="E-mail"
                    value={selectedContact.email || "Non renseigné"}
                  />
                  <DetailRow
                    icon={Building2}
                    label="Société"
                    value={selectedContact.company || "Non renseignée"}
                  />
                  <DetailRow
                    icon={BookUser}
                    label="Source"
                    value={sourceLabel(selectedContact.source)}
                  />
                  {selectedContact.lastOrderRef ? (
                    <DetailRow
                      icon={History}
                      label="Dernière commande"
                      value={selectedContact.lastOrderRef}
                    />
                  ) : null}
                </div>

                <Button
                  onClick={() => callContact(selectedContact)}
                  disabled={!voipRegistered || isInCall}
                  className="mt-5 h-12 w-full rounded-2xl bg-accent font-bold text-ink hover:bg-accent/80"
                >
                  <Phone className="mr-2 h-4 w-4" />
                  Appeler ce contact
                </Button>

                {selectedContact.notes ? (
                  <div className="mt-5 rounded-2xl border border-border bg-muted p-4">
                    <p className="text-xs font-semibold text-muted-foreground">Notes</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">
                      {selectedContact.notes}
                    </p>
                  </div>
                ) : null}

                {!selectedContact.id.startsWith("history:") ? (
                  <Button
                    variant="ghost"
                    onClick={() => void removeContact(selectedContact)}
                    className="mt-4 w-full rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Supprimer de l’annuaire
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-border bg-muted p-4">
                  <p className="text-sm font-semibold">Annuaire centralisé</p>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Contacts manuels, clients Shopify/WooCommerce et numéros récents sont regroupés
                    au même endroit.
                  </p>
                </div>
                <Button
                  onClick={() => setShowContactForm(true)}
                  className="w-full rounded-xl bg-accent font-semibold text-ink hover:bg-accent/80"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Nouveau contact
                </Button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {showAudioStudio ? (
        <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/35 p-3 backdrop-blur-sm md:p-5">
          <div className="mx-auto max-w-6xl rounded-[30px] border border-slate-200 bg-[#f7f9fc] p-3 text-slate-950 shadow-[0_30px_100px_rgba(15,23,42,0.22)] md:p-4">
            <div className="sticky top-0 z-10 mb-3 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-700">
                  <Music className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display font-semibold text-slate-950">Accueil & attente</p>
                  <p className="text-xs text-slate-500">
                    Message d'accueil, fond musical, musique d'attente et mixage du standard.
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setShowAudioStudio(false);
                  holdAudioSyncedRef.current = false;
                  void prepareHoldAudio({ data: undefined }).then((result) => {
                    if (!result.ok) toast.error(result.message);
                  });
                }}
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <TelephonySettings audioOnly />
          </div>
        </div>
      ) : null}
    </div>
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
    <div className="mx-auto max-w-md text-center">
      <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-accent/35 ring-8 ring-accent/15">
        <Phone className="h-8 w-8 text-ink" />
      </span>
      <h2 className="mt-5 font-display text-2xl font-bold">Composer un appel</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {voipRegistered
          ? "Le correspondant sera appelé depuis votre ligne AlloClient."
          : "Passez en Disponible et attendez la connexion du poste VoIP."}
      </p>

      <div className="mt-6 rounded-2xl border border-border bg-card p-2 shadow-sm">
        <div className="flex gap-2">
          <label className="relative shrink-0">
            <span className="sr-only">Pays et indicatif</span>
            <select
              value={callingCountryCode}
              onChange={(event) =>
                setCallingCountryCode(event.target.value as CallingCountryCode)
              }
              disabled={callState !== "idle"}
              className="h-14 min-w-[132px] appearance-none rounded-xl border border-border bg-muted px-3 pr-8 text-sm font-semibold text-foreground outline-none transition hover:bg-secondary focus:border-ink disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Pays et indicatif téléphonique"
            >
              {CALLING_COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.flag} {country.callingCode} · {country.name}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              ▾
            </span>
          </label>

          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
              {callingCountry.callingCode}
            </span>
            <Input
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onCall();
              }}
              placeholder={callingCountry.example}
              className="h-14 border-input bg-background pl-14 pr-11 text-center text-lg font-semibold tracking-wide text-foreground"
            />
            {number ? (
              <button
                type="button"
                onClick={() => setNumber(number.slice(0, -1))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Effacer"
              >
                <Delete className="h-5 w-5" />
              </button>
            ) : null}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 px-1 text-[11px] text-muted-foreground">
          <span>{callingCountry.flag} {callingCountry.name}</span>
          <span>
            Format envoyé : {normalizePhone(number, callingCountry.callingCode) || "—"}
          </span>
        </div>
      </div>

      <div className="mx-auto mt-5 grid max-w-xs grid-cols-3 gap-2">
        {digits.map(([digit, letters]) => (
          <button
            key={digit}
            type="button"
            onClick={() => onDigit(digit)}
            className="flex h-14 flex-col items-center justify-center rounded-2xl border border-border bg-muted text-lg font-semibold transition hover:bg-secondary"
          >
            {digit}
            {letters ? <span className="text-[8px] tracking-[0.16em] text-muted-foreground">{letters}</span> : null}
          </button>
        ))}
      </div>

      <Button
        onClick={onCall}
        disabled={!voipRegistered || !number.trim() || callState !== "idle"}
        className="mt-6 h-14 min-w-52 rounded-2xl bg-accent text-base font-bold text-ink hover:bg-accent/80"
      >
        <PhoneCall className="mr-2 h-5 w-5" />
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
        {callState === "incoming"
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

      {callState === "incoming" ? (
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
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted p-3.5">
      <span
        className={cn(
          "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
          ok ? "bg-accent/35 text-ink" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold">{value}</p>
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
