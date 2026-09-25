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
import { getLineActivationState } from "@/lib/telephony.functions";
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

function normalizePhone(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0033")) digits = digits.slice(4);
  else if (digits.startsWith("33") && digits.length >= 11) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) return `+33${digits.slice(1)}`;
  if (digits.length === 9) return `+33${digits}`;
  if (raw.startsWith("+") && digits.length >= 10 && digits.length <= 14) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  return digits.length >= 10 && digits.length <= 14 ? `+${digits}` : "";
}

function toSipDialString(value: string) {
  const phone = normalizePhone(value);
  if (!phone) return "";
  if (phone.startsWith("+33")) return `0${phone.slice(3)}`;
  return phone.startsWith("+") ? `00${phone.slice(1)}` : phone.replace(/\D/g, "");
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
    const phone = normalizePhone(dialNumber);
    const dial = toSipDialString(dialNumber);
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

  const isInCall = callState === "incoming" || callState === "ringing" || callState === "connected";

  return (
    <div className="fixed inset-0 z-[80] flex min-h-dvh flex-col overflow-hidden bg-slate-950 text-slate-100">
      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 bg-slate-950/95 px-4 backdrop-blur md:px-6">
        <Link
          to="/dashboard"
          className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          aria-label="Retour au tableau de bord"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
            <Headset className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-semibold md:text-lg">
              Centre d’appels
            </h1>
            <p className="truncate text-[11px] text-slate-400 md:text-xs">
              Poste opérateur AlloClient · {lineNumber}
            </p>
          </div>
        </div>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Badge
            className={cn(
              "rounded-full border px-3 py-1 font-medium",
              voipRegistered
                ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                : gatewayReady
                  ? "border-amber-400/20 bg-amber-400/10 text-amber-200"
                  : "border-rose-400/20 bg-rose-400/10 text-rose-200",
            )}
          >
            <CircleDot className="mr-1.5 h-3 w-3" />
            {voipRegistered
              ? "Poste VoIP connecté"
              : gatewayReady
                ? "Téléphonie OK · WebRTC en connexion"
                : "Passerelle à vérifier"}
          </Badge>

          <div className="flex rounded-xl border border-white/10 bg-white/5 p-1">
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
                      ? "bg-emerald-400 text-slate-950"
                      : value === "busy"
                        ? "bg-rose-400 text-slate-950"
                        : "bg-amber-300 text-slate-950"
                    : "text-slate-400 hover:text-white",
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
            className="hidden rounded-xl px-3 text-slate-300 hover:bg-white/10 hover:text-white sm:flex"
            title="Message d'accueil, sonnerie et musique d'attente"
          >
            <Music className="mr-2 h-4 w-4" />
            Accueil & attente
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void sipConfig.refetch()}
            className="rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
            title="Actualiser la connexion"
          >
            <Settings2 className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)_360px]">
        <aside className="hidden min-h-0 flex-col border-r border-white/10 bg-slate-950/80 xl:flex">
          <div className="border-b border-white/10 p-4">
            <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => setLeftView("contacts")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold",
                  leftView === "contacts" ? "bg-white/10 text-white" : "text-slate-500",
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
                  leftView === "history" ? "bg-white/10 text-white" : "text-slate-500",
                )}
              >
                <History className="h-3.5 w-3.5" />
                Historique
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nom, société, téléphone…"
                className="h-10 border-white/10 bg-white/5 pl-9 text-slate-100 placeholder:text-slate-500"
              />
            </div>

            {leftView === "contacts" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  onClick={() => setShowContactForm(true)}
                  className="rounded-xl bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Ajouter
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={importingContacts}
                  onClick={() => void runImport()}
                  className="rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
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
                  <div className="rounded-xl border border-amber-300/15 bg-amber-300/[0.06] p-3 text-xs text-amber-100">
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
                          ? "border-emerald-400/30 bg-emerald-400/[0.07]"
                          : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5 text-slate-300">
                          <UserRound className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{contact.name}</p>
                          <p className="truncate text-xs text-slate-500">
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
                          className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300 disabled:opacity-30"
                          title="Appeler"
                        >
                          <Phone className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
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
                        className="rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "grid h-9 w-9 place-items-center rounded-xl",
                              isLive
                                ? "bg-emerald-400/15 text-emerald-300"
                                : "bg-white/5 text-slate-400",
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
                            <p className="truncate text-[11px] text-slate-500">
                              {call.summary || call.status}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-600">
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

        <main className="min-h-0 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.10),transparent_38%),linear-gradient(to_bottom,#020617,#0f172a)]">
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
              <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] px-4 py-3 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">Le serveur WebRTC est prêt, mais ce compte n'a pas encore de ligne attribuée.</p>
                  <p className="mt-1 text-xs text-amber-100/70">
                    Une ligne doit être rattachée au compte avant de fournir les identifiants SIP du poste navigateur.
                  </p>
                </div>
                <Button asChild variant="outline" className="shrink-0 border-amber-200/20 bg-amber-200/5 text-amber-50 hover:bg-amber-200/10">
                  <Link to="/dashboard/telephone">Configurer la ligne</Link>
                </Button>
              </div>
            ) : voipError || sipConfig.data?.message ? (
              <div className="mt-4 rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] px-4 py-3 text-sm text-amber-100">
                {voipError || sipConfig.data?.message}
              </div>
            ) : null}

            <section className="flex flex-1 items-center justify-center py-6 md:py-8">
              <div className="w-full max-w-3xl rounded-[32px] border border-white/10 bg-white/[0.045] p-5 shadow-2xl shadow-black/30 backdrop-blur-xl md:p-8">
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
                    voipRegistered={voipRegistered}
                    callState={callState}
                    onDigit={sendDtmf}
                    onCall={startOutboundCall}
                  />
                )}

                {isInCall ? (
                  <div className="mt-6 rounded-2xl border border-white/10 bg-slate-950/45 p-4 text-left">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold">Notes de l’appel</p>
                      <span className="text-[10px] uppercase tracking-wide text-slate-600">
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
                      className="mt-3 min-h-24 w-full resize-none rounded-xl border border-white/10 bg-white/[0.035] p-3 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-emerald-400/30"
                    />
                  </div>
                ) : null}

                <div className="mt-7 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className={cn(
                          "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                          microphoneReady
                            ? "bg-emerald-400/15 text-emerald-300"
                            : "bg-white/5 text-slate-400",
                        )}
                      >
                        <Mic className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {microphoneReady ? "Microphone autorisé" : "Préparer le casque"}
                        </p>
                        <p className="truncate text-xs text-slate-500">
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
                        className="h-10 max-w-full rounded-xl border border-white/10 bg-slate-900 px-3 text-xs text-slate-200 outline-none"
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
                      className="h-10 rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                    >
                      {microphoneReady ? "Désactiver" : "Tester le micro"}
                    </Button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </main>

        <aside className="hidden min-h-0 flex-col border-l border-white/10 bg-slate-950/80 xl:flex">
          <div className="border-b border-white/10 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Fiche contact
            </p>
            {selectedContact ? (
              <div className="mt-4 flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                  <UserRound className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{selectedContact.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {selectedContact.company || sourceLabel(selectedContact.source)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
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
                  className="mt-5 h-12 w-full rounded-2xl bg-emerald-400 font-bold text-slate-950 hover:bg-emerald-300"
                >
                  <Phone className="mr-2 h-4 w-4" />
                  Appeler ce contact
                </Button>

                {selectedContact.notes ? (
                  <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-xs font-semibold text-slate-400">Notes</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                      {selectedContact.notes}
                    </p>
                  </div>
                ) : null}

                {!selectedContact.id.startsWith("history:") ? (
                  <Button
                    variant="ghost"
                    onClick={() => void removeContact(selectedContact)}
                    className="mt-4 w-full rounded-xl text-rose-300 hover:bg-rose-400/10 hover:text-rose-200"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Supprimer de l’annuaire
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-sm font-semibold">Annuaire centralisé</p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Contacts manuels, clients Shopify/WooCommerce et numéros récents sont regroupés
                    au même endroit.
                  </p>
                </div>
                <Button
                  onClick={() => setShowContactForm(true)}
                  className="w-full rounded-xl bg-emerald-400 text-slate-950 hover:bg-emerald-300"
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
        <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/90 p-3 backdrop-blur-md md:p-6">
          <div className="mx-auto min-h-full max-w-6xl rounded-[28px] border border-white/10 bg-background p-4 text-foreground shadow-2xl md:p-6">
            <div className="sticky top-0 z-10 mb-5 flex items-center justify-between gap-4 rounded-2xl border bg-background/95 p-3 backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Music className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display font-semibold">Accueil & attente</p>
                  <p className="text-xs text-muted-foreground">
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
            <TelephonySettings />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DialerPanel({
  number,
  setNumber,
  voipRegistered,
  callState,
  onDigit,
  onCall,
}: {
  number: string;
  setNumber: (value: string) => void;
  voipRegistered: boolean;
  callState: CallState;
  onDigit: (digit: string) => void;
  onCall: () => void;
}) {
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
      <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-400/15 ring-8 ring-emerald-400/[0.04]">
        <Phone className="h-8 w-8 text-emerald-300" />
      </span>
      <h2 className="mt-5 font-display text-2xl font-bold">Composer un appel</h2>
      <p className="mt-2 text-sm text-slate-500">
        {voipRegistered
          ? "Le correspondant sera appelé depuis votre ligne AlloClient."
          : "Passez en Disponible et attendez la connexion du poste VoIP."}
      </p>

      <div className="relative mt-6">
        <Input
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onCall();
          }}
          placeholder="06 12 34 56 78"
          className="h-14 border-white/10 bg-slate-950/60 pr-12 text-center text-xl font-semibold tracking-wide text-white"
        />
        {number ? (
          <button
            type="button"
            onClick={() => setNumber(number.slice(0, -1))}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
            aria-label="Effacer"
          >
            <Delete className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <div className="mx-auto mt-5 grid max-w-xs grid-cols-3 gap-2">
        {digits.map(([digit, letters]) => (
          <button
            key={digit}
            type="button"
            onClick={() => onDigit(digit)}
            className="flex h-14 flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-lg font-semibold transition hover:bg-white/[0.09]"
          >
            {digit}
            {letters ? <span className="text-[8px] tracking-[0.16em] text-slate-600">{letters}</span> : null}
          </button>
        ))}
      </div>

      <Button
        onClick={onCall}
        disabled={!voipRegistered || !number.trim() || callState !== "idle"}
        className="mt-6 h-14 min-w-52 rounded-2xl bg-emerald-400 text-base font-bold text-slate-950 hover:bg-emerald-300"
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
            ? "bg-emerald-400/15 text-emerald-300 ring-emerald-400/[0.04]"
            : "bg-sky-400/15 text-sky-300 ring-sky-400/[0.04]",
        )}
      >
        <UserRound className="h-10 w-10" />
      </span>
      <Badge className="mt-5 rounded-full bg-white/10 text-slate-200 hover:bg-white/10">
        {callState === "incoming"
          ? "APPEL ENTRANT"
          : callState === "ringing"
            ? "SONNERIE…"
            : "EN LIGNE"}
      </Badge>
      <h2 className="mt-4 font-display text-3xl font-bold tracking-tight">
        {displayPhone(remotePhone)}
      </h2>
      <p className="mt-2 text-sm text-slate-500">
        {callState === "connected" ? formatDuration(callSeconds) : "Connexion en cours"}
      </p>

      {callState === "incoming" ? (
        <div className="mt-8 flex justify-center gap-3">
          <Button
            onClick={onAnswer}
            className="h-14 rounded-2xl bg-emerald-400 px-8 font-bold text-slate-950 hover:bg-emerald-300"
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
                  className="h-9 rounded-lg border border-white/10 bg-white/[0.04] text-xs font-semibold hover:bg-white/[0.09]"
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
                  className="h-10 border-white/10 bg-white/[0.04] text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={!transferTarget.trim()}
                  onClick={() => onTransfer(transferTarget)}
                  className="h-10 shrink-0 rounded-xl border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]"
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
        <button type="button" onClick={onCancel} className="text-xs text-slate-500 hover:text-white">
          Annuler
        </button>
      </div>
      <div className="mt-4 space-y-3">
        <Input
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
          placeholder="Nom *"
          className="border-white/10 bg-white/5"
        />
        <Input
          value={value.company}
          onChange={(event) => onChange({ ...value, company: event.target.value })}
          placeholder="Entreprise"
          className="border-white/10 bg-white/5"
        />
        <Input
          value={value.phone}
          onChange={(event) => onChange({ ...value, phone: event.target.value })}
          placeholder="Téléphone *"
          className="border-white/10 bg-white/5"
        />
        <Input
          value={value.email}
          onChange={(event) => onChange({ ...value, email: event.target.value })}
          placeholder="E-mail"
          className="border-white/10 bg-white/5"
        />
        <textarea
          value={value.notes}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          placeholder="Notes"
          className="min-h-28 w-full resize-none rounded-xl border border-white/10 bg-white/5 p-3 text-sm outline-none placeholder:text-slate-600"
        />
      </div>
      <Button
        onClick={onSave}
        disabled={saving}
        className="mt-4 w-full rounded-xl bg-emerald-400 text-slate-950 hover:bg-emerald-300"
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
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3.5">
      <span
        className={cn(
          "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
          ok ? "bg-emerald-400/15 text-emerald-300" : "bg-white/5 text-slate-500",
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-slate-500">{label}</p>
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
        "flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-2 py-3 text-xs transition",
        active
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
          : "border-white/10 bg-white/[0.035] text-slate-300 hover:bg-white/[0.07]",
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
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-slate-400">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wide text-slate-600">{label}</p>
        <p className="truncate text-sm font-medium text-slate-200">{value}</p>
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
    <div className="rounded-2xl border border-dashed border-white/10 p-5 text-center">
      <Icon className="mx-auto h-5 w-5 text-slate-600" />
      <p className="mt-2 text-sm font-semibold text-slate-400">{title}</p>
      <p className="mt-1 text-xs leading-5 text-slate-600">{body}</p>
    </div>
  );
}
