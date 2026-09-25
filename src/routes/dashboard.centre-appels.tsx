import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bot,
  CircleDot,
  Clock3,
  Headphones,
  Headset,
  History,
  Mic,
  MicOff,
  MoreHorizontal,
  Pause,
  Phone,
  PhoneCall,
  PhoneForwarded,
  PhoneIncoming,
  PhoneOff,
  Radio,
  Search,
  Settings2,
  UserRound,
  UsersRound,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
          "Console opérateur AlloClient pour superviser les appels, préparer le poste VoIP navigateur et reprendre la main sur l’agent IA.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CallCenterPage,
});

type OperatorStatus = "available" | "busy" | "away";

function formatDuration(seconds?: number | null) {
  if (!seconds || seconds < 1) return "00:00";
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function CallCenterPage() {
  const fetchCalls = useServerFn(listLiveCalls);
  const fetchStatus = useServerFn(getGatewayStatus);
  const fetchLineActivation = useServerFn(getLineActivationState);

  const [operatorStatus, setOperatorStatus] = useState<OperatorStatus>("available");
  const [muted, setMuted] = useState(false);
  const [onHold, setOnHold] = useState(false);
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [microphoneReady, setMicrophoneReady] = useState(false);
  const [microphoneError, setMicrophoneError] = useState("");
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const streamRef = useRef<MediaStream | null>(null);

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
    refetchInterval: 3_000,
  });

  const rows = calls.data?.ok ? calls.data.calls : [];
  const activeCall = rows.find((call) => call.status !== "termine") ?? null;
  const filteredRows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows.slice(0, 8);
    return rows
      .filter((call) =>
        [call.from, call.to, call.summary ?? "", call.status]
          .join(" ")
          .toLowerCase()
          .includes(needle),
      )
      .slice(0, 8);
  }, [rows, search]);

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

  // La partie SIP/WebRTC n'est volontairement pas simulée.
  // Le poste devient réellement décrochable uniquement après ajout du transport
  // WSS + endpoint WebRTC dans Asterisk et d'un client SIP navigateur authentifié.
  const browserVoipConnected = false;

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const prepareMicrophone = async () => {
    setMicrophoneError("");
    try {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true,
      });
      streamRef.current = stream;
      setMicrophoneReady(true);
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((device) => device.kind === "audioinput");
      setAudioDevices(inputs);
      const activeId = stream.getAudioTracks()[0]?.getSettings().deviceId;
      if (activeId) setSelectedDeviceId(activeId);
    } catch {
      setMicrophoneReady(false);
      setMicrophoneError(
        "Autorisez le microphone dans le navigateur pour utiliser le poste opérateur.",
      );
    }
  };

  const releaseMicrophone = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setMicrophoneReady(false);
    setMuted(false);
  };

  const toggleMute = () => {
    const next = !muted;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  };

  return (
    <div className="fixed inset-0 z-[80] flex min-h-dvh flex-col overflow-hidden bg-slate-950 text-slate-100">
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
              gatewayReady
                ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                : "border-amber-400/20 bg-amber-400/10 text-amber-200",
            )}
          >
            <CircleDot className="mr-1.5 h-3 w-3" />
            {gatewayReady ? "Passerelle connectée" : "Passerelle à vérifier"}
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
                onClick={() => setOperatorStatus(value)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition",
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

        <Button
          variant="ghost"
          size="icon"
          className="rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <Settings2 className="h-4 w-4" />
        </Button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
        <aside className="hidden min-h-0 flex-col border-r border-white/10 bg-slate-950/80 xl:flex">
          <div className="border-b border-white/10 p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Numéro, client, statut…"
                className="h-10 border-white/10 bg-white/5 pl-9 text-slate-100 placeholder:text-slate-500"
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Metric value={String(activeCall ? 1 : 0)} label="En cours" />
              <Metric
                value={String(rows.filter((call) => call.status !== "termine").length)}
                label="Actifs"
              />
              <Metric value={String(rows.length)} label="Aujourd’hui" />
            </div>
          </div>

          <div className="flex items-center justify-between px-4 pb-2 pt-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Flux d’appels
              </p>
              <p className="mt-1 text-xs text-slate-400">Actualisation automatique</p>
            </div>
            <History className="h-4 w-4 text-slate-500" />
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-4">
            {filteredRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">
                Aucun appel à afficher.
              </div>
            ) : (
              filteredRows.map((call) => {
                const isLive = call.status !== "termine";
                return (
                  <article
                    key={call.callSid}
                    className={cn(
                      "rounded-2xl border p-3.5 transition",
                      isLive
                        ? "border-emerald-400/25 bg-emerald-400/[0.07]"
                        : "border-white/10 bg-white/[0.03]",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                          isLive
                            ? "bg-emerald-400/15 text-emerald-300"
                            : "bg-white/5 text-slate-400",
                        )}
                      >
                        {call.direction === "outbound" ? (
                          <PhoneCall className="h-4 w-4" />
                        ) : (
                          <PhoneIncoming className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-100">
                          {call.from || "Numéro masqué"}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          vers {call.to || lineNumber}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2 py-1 text-[10px] font-semibold",
                          isLive
                            ? "bg-emerald-400/15 text-emerald-300"
                            : "bg-white/5 text-slate-400",
                        )}
                      >
                        {isLive ? "EN LIGNE" : "TERMINÉ"}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
                      <Clock3 className="h-3.5 w-3.5" />
                      {new Date(call.startedAt).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      <span>·</span>
                      <span>{formatDuration(call.durationSeconds)}</span>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </aside>

        <main className="min-h-0 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.10),transparent_38%),linear-gradient(to_bottom,#020617,#0f172a)]">
          <div className="mx-auto flex min-h-full max-w-5xl flex-col px-4 py-5 md:px-8 md:py-8">
            <section className="grid gap-3 md:grid-cols-3">
              <StatusCard
                icon={Headphones}
                label="Poste navigateur"
                value={microphoneReady ? "Micro prêt" : "Micro non autorisé"}
                ok={microphoneReady}
              />
              <StatusCard
                icon={Radio}
                label="Ligne téléphonique"
                value={gatewayReady ? "Connectée" : "Connexion en cours"}
                ok={gatewayReady}
              />
              <StatusCard
                icon={UsersRound}
                label="Routage humain"
                value={browserVoipConnected ? "WebRTC actif" : "WebRTC à raccorder"}
                ok={browserVoipConnected}
              />
            </section>

            <section className="flex flex-1 items-center justify-center py-7 md:py-10">
              <div className="w-full max-w-3xl rounded-[32px] border border-white/10 bg-white/[0.045] p-5 shadow-2xl shadow-black/30 backdrop-blur-xl md:p-8">
                {activeCall ? (
                  <>
                    <div className="flex flex-col items-center text-center">
                      <span className="grid h-20 w-20 place-items-center rounded-full bg-emerald-400/15 ring-8 ring-emerald-400/[0.04]">
                        <UserRound className="h-9 w-9 text-emerald-300" />
                      </span>
                      <Badge className="mt-5 rounded-full bg-emerald-400/15 text-emerald-300 hover:bg-emerald-400/15">
                        Appel détecté sur la ligne
                      </Badge>
                      <h2 className="mt-4 font-display text-3xl font-bold tracking-tight md:text-4xl">
                        {activeCall.from || "Numéro masqué"}
                      </h2>
                      <p className="mt-2 text-sm text-slate-400">
                        Appel vers {activeCall.to || lineNumber}
                      </p>
                    </div>

                    <div className="mx-auto mt-8 grid max-w-xl grid-cols-4 gap-3 md:grid-cols-6">
                      <CallAction
                        icon={muted ? MicOff : Mic}
                        label={muted ? "Réactiver" : "Muet"}
                        active={muted}
                        onClick={toggleMute}
                        disabled={!microphoneReady}
                      />
                      <CallAction
                        icon={Pause}
                        label="Attente"
                        active={onHold}
                        onClick={() => setOnHold((value) => !value)}
                        disabled={!browserVoipConnected}
                      />
                      <CallAction
                        icon={PhoneForwarded}
                        label="Transférer"
                        disabled={!browserVoipConnected}
                      />
                      <CallAction icon={Bot} label="Rendre à l’IA" disabled={!browserVoipConnected} />
                      <CallAction icon={Volume2} label="Audio" />
                      <CallAction icon={MoreHorizontal} label="Plus" />
                    </div>

                    <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                      <Button
                        className="h-14 rounded-2xl bg-emerald-400 px-8 text-base font-bold text-slate-950 hover:bg-emerald-300"
                        disabled={!browserVoipConnected}
                        title={
                          browserVoipConnected
                            ? "Décrocher l’appel"
                            : "Le transport WebRTC Asterisk doit d’abord être raccordé"
                        }
                      >
                        <Phone className="mr-2 h-5 w-5" />
                        Décrocher dans l’application
                      </Button>
                      <Button
                        variant="outline"
                        className="h-14 rounded-2xl border-rose-400/20 bg-rose-400/10 px-7 text-rose-200 hover:bg-rose-400/15 hover:text-rose-100"
                        disabled={!browserVoipConnected}
                      >
                        <PhoneOff className="mr-2 h-5 w-5" />
                        Refuser
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="py-4 text-center md:py-8">
                    <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-white/5 ring-8 ring-white/[0.025]">
                      <Headset className="h-10 w-10 text-slate-400" />
                    </span>
                    <h2 className="mt-7 font-display text-3xl font-bold">Poste opérateur prêt</h2>
                    <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400">
                      Les appels apparaîtront ici en temps réel. Une fois le transport WebRTC
                      Asterisk activé, l’opérateur pourra décrocher directement dans le navigateur,
                      parler avec le client, mettre en attente puis transférer.
                    </p>
                  </div>
                )}

                <div className="mt-8 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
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
                              ? audioDevices.find((d) => d.deviceId === selectedDeviceId)?.label ||
                                "Périphérique audio prêt"
                              : "Autorisez le micro pour préparer le poste VoIP.")}
                        </p>
                      </div>
                    </div>

                    {microphoneReady && audioDevices.length > 0 ? (
                      <select
                        value={selectedDeviceId}
                        onChange={(event) => {
                          setSelectedDeviceId(event.target.value);
                          void prepareMicrophone();
                        }}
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
                      onClick={
                        microphoneReady
                          ? releaseMicrophone
                          : () => void prepareMicrophone()
                      }
                      className="h-10 rounded-xl border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                    >
                      {microphoneReady ? "Désactiver" : "Autoriser le micro"}
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            {!browserVoipConnected ? (
              <div className="rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] px-4 py-3 text-sm text-amber-100">
                <span className="font-semibold">Étape serveur restante :</span>{" "}
                activer SIP over WebSocket sécurisé (WSS) + WebRTC dans Asterisk, puis attribuer
                un identifiant SIP opérateur à chaque entreprise. L’interface ne simule pas le
                décrochage tant que ce lien n’existe pas réellement.
              </div>
            ) : null}
          </div>
        </main>

        <aside className="hidden min-h-0 flex-col border-l border-white/10 bg-slate-950/80 xl:flex">
          <div className="border-b border-white/10 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Fiche appel
            </p>
            {activeCall ? (
              <div className="mt-4 flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/5">
                  <UserRound className="h-5 w-5 text-slate-300" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{activeCall.from}</p>
                  <p className="text-xs text-slate-500">
                    {activeCall.direction === "outbound" ? "Appel sortant" : "Appel entrant"}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Aucun appel actif.</p>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <div className="grid grid-cols-2 gap-3">
              <InfoCard label="Canal" value={activeCall ? "Téléphone" : "—"} />
              <InfoCard
                label="Durée"
                value={activeCall ? formatDuration(activeCall.durationSeconds) : "—"}
              />
              <InfoCard label="Opérateur" value="Vous" />
              <InfoCard label="IA" value={activeCall ? "Active" : "En veille"} />
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Notes opérateur</p>
                <span className="text-[11px] text-slate-500">Privées</span>
              </div>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Contexte, demande du client, action à effectuer…"
                className="mt-3 min-h-36 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.035] p-3 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-emerald-400/30"
              />
              <Button
                className="mt-3 w-full rounded-xl"
                variant="outline"
                disabled={!notes.trim()}
              >
                Enregistrer la note
              </Button>
            </div>

            <div className="mt-7">
              <p className="text-sm font-semibold">Parcours recommandé</p>
              <div className="mt-3 space-y-3 text-xs text-slate-400">
                <TimelineStep
                  icon={PhoneIncoming}
                  title="Appel reçu"
                  body="Le numéro AlloClient reçoit le client."
                  done={Boolean(activeCall)}
                />
                <TimelineStep
                  icon={Bot}
                  title="IA en première ligne"
                  body="L’agent qualifie la demande et collecte le contexte."
                  done={Boolean(activeCall)}
                />
                <TimelineStep
                  icon={Headset}
                  title="Reprise humaine"
                  body="L’opérateur accepte le transfert depuis cette console."
                  done={browserVoipConnected}
                />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2.5">
      <p className="font-display text-lg font-bold">{value}</p>
      <p className="mt-0.5 text-[10px] text-slate-500">{label}</p>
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
  disabled = false,
  onClick,
}: {
  icon: typeof Mic;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-2 py-3 text-xs transition",
        active
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
          : "border-white/10 bg-white/[0.035] text-slate-300 hover:bg-white/[0.07]",
        disabled && "cursor-not-allowed opacity-35 hover:bg-white/[0.035]",
      )}
    >
      <Icon className="h-5 w-5" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <p className="text-[10px] uppercase tracking-wide text-slate-600">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-slate-200">{value}</p>
    </div>
  );
}

function TimelineStep({
  icon: Icon,
  title,
  body,
  done,
}: {
  icon: typeof PhoneIncoming;
  title: string;
  body: string;
  done: boolean;
}) {
  return (
    <div className="flex gap-3">
      <span
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
          done ? "bg-emerald-400/15 text-emerald-300" : "bg-white/5 text-slate-600",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div>
        <p className={cn("font-medium", done ? "text-slate-200" : "text-slate-500")}>{title}</p>
        <p className="mt-0.5 leading-5 text-slate-600">{body}</p>
      </div>
    </div>
  );
}
