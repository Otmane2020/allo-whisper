import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { Headphones, Loader2, PhoneCall, PhoneOff, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getOperatorSipConfig, requestProspectLiveMonitor } from "@/lib/call-center.functions";
import { callSalesProspect } from "@/lib/prospects.functions";

type Prospect = { id: string; company_name: string; phone: string | null };
type Stage = "idle" | "preparing" | "calling" | "dialing" | "ringing" | "connected" | "voicemail" | "ended" | "stopped" | "error";
type JsSipSession = {
  connection?: RTCPeerConnection;
  answer: (options: Record<string, unknown>) => void;
  mute?: (options: Record<string, unknown>) => void;
  terminate?: () => void;
  on?: (event: string, handler: (...args: any[]) => void) => void;
};
type JsSipUA = {
  start: () => void;
  stop: () => void;
  on: (event: string, handler: (...args: any[]) => void) => void;
};

const JSSIP_URL = "https://esm.sh/jssip@3.13.8?bundle";

const LABELS: Record<Stage, string> = {
  idle: "Prêt à appeler",
  preparing: "Connexion du poste d'écoute…",
  calling: "Olivia lance l'appel…",
  dialing: "Composition du numéro…",
  ringing: "Sonnerie / connexion audio…",
  connected: "Écoute en direct",
  voicemail: "Messagerie du prospect",
  ended: "Appel terminé",
  stopped: "Écoute arrêtée",
  error: "Connexion impossible",
};

export function ProspectLiveMonitorDialog({
  prospect,
  onClose,
  onCallStarted,
}: {
  prospect: Prospect | null;
  onClose: () => void;
  onCallStarted?: () => void;
}) {
  const getSip = useServerFn(getOperatorSipConfig);
  const requestMonitor = useServerFn(requestProspectLiveMonitor);
  const call = useServerFn(callSalesProspect);

  const [stage, setStage] = useState<Stage>("idle");
  const [message, setMessage] = useState("");
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [callStarted, setCallStarted] = useState(false);

  const uaRef = useRef<JsSipUA | null>(null);
  const sipSessionRef = useRef<JsSipSession | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pollingRef = useRef<number | null>(null);
  const runRef = useRef(0);
  const busyRef = useRef(false);
  const receivedAudioRef = useRef(false);
  const audioPlayingRef = useRef(false);

  const stopListening = useCallback(() => {
    runRef.current += 1;
    busyRef.current = false;
    audioPlayingRef.current = false;
    if (pollingRef.current !== null) window.clearTimeout(pollingRef.current);
    pollingRef.current = null;
    try { sipSessionRef.current?.terminate?.(); } catch { /* connection already closed */ }
    sipSessionRef.current = null;
    try { uaRef.current?.stop(); } catch { /* transport already stopped */ }
    uaRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (prospect) {
      setStage("idle");
      setMessage("");
      setAudioBlocked(false);
      setCallStarted(false);
      receivedAudioRef.current = false;
      audioPlayingRef.current = false;
    }
    return () => stopListening();
  }, [prospect?.id, stopListening]);

  const close = () => {
    stopListening();
    onClose();
  };

  const start = async () => {
    if (!prospect?.phone || busyRef.current) return;
    busyRef.current = true;
    const run = ++runRef.current;
    setStage("preparing");
    setMessage("");
    setAudioBlocked(false);
    receivedAudioRef.current = false;
    audioPlayingRef.current = false;

    const isCurrent = () => runRef.current === run;
    try {
      // Refuse to incur an outbound call until the authenticated SIP listener is ready.
      const config = await getSip({ data: undefined });
      if (!isCurrent()) return;
      if (!config.ok || !config.ready || !config.wssUrl || !config.sipDomain || !config.username || !config.password) {
        throw new Error(config.message || "Le poste d'écoute WebRTC n'est pas prêt. Vérifiez la ligne associée à votre compte.");
      }

      const imported = (await import(/* @vite-ignore */ JSSIP_URL)) as any;
      if (!isCurrent()) return;
      const lib = imported.default ?? imported;
      const UA = imported.UA ?? lib.UA;
      const WebSocketInterface = imported.WebSocketInterface ?? lib.WebSocketInterface;
      if (!UA || !WebSocketInterface) throw new Error("Le module WebRTC n'a pas pu être chargé.");

      const ua: JsSipUA = new UA({
        sockets: [new WebSocketInterface(config.wssUrl)],
        uri: `sip:${config.username}@${config.sipDomain}`,
        password: config.password,
        register: true,
        session_timers: false,
        register_expires: 120,
      });
      uaRef.current = ua;

      // Only answer Asterisk's dedicated supervisor channel, never an ordinary customer call.
      ua.on("newRTCSession", ({ session, originator }: { session: JsSipSession; originator: string }) => {
        if (!isCurrent() || originator !== "remote") return;
        const identity = String((session as any)?.remote_identity?.uri?.user ?? "").toLowerCase();
        if (identity !== "monitor") return;
        if (sipSessionRef.current && sipSessionRef.current !== session) {
          try { session.terminate?.(); } catch {}
          return;
        }
        sipSessionRef.current = session;

        const receiveAudio = (event: RTCTrackEvent) => {
          if (!isCurrent() || event.track?.kind !== "audio") return;
          const player = audioRef.current;
          if (!player) return;
          receivedAudioRef.current = true;
          player.srcObject = event.streams?.[0] ?? new MediaStream([event.track]);
          player.muted = false;
          player.volume = 1;
          void player.play().then(() => {
            if (isCurrent()) {
              audioPlayingRef.current = true;
              setAudioBlocked(false);
              setStage("connected");
              setMessage("Vous écoutez Olivia et le prospect, sans pouvoir intervenir.");
            }
          }).catch(() => {
            if (isCurrent()) {
              audioPlayingRef.current = false;
              setStage("ringing");
              setAudioBlocked(true);
              setMessage("Le navigateur a bloqué le son. Cliquez sur « Activer le son ».");
            }
          });
        };
        const attachAudio = () => {
          const connection = session.connection;
          if (!connection || (connection as any).__alloclientMonitorAttached) return;
          (connection as any).__alloclientMonitorAttached = true;
          connection.addEventListener("track", receiveAudio);
          for (const receiver of connection.getReceivers?.() ?? []) {
            if (receiver.track?.kind === "audio") receiveAudio({ track: receiver.track, streams: [] } as unknown as RTCTrackEvent);
          }
        };
        attachAudio();
        session.on?.("peerconnection", attachAudio);
        session.on?.("confirmed", () => {
          if (!isCurrent()) return;
          try { session.mute?.({ audio: true }); } catch {}
          setStage(audioPlayingRef.current ? "connected" : "ringing");
          setMessage(audioPlayingRef.current ? "Vous écoutez Olivia et le prospect, sans pouvoir intervenir." : "Connexion du flux audio WebRTC en cours…");
        });
        session.on?.("ended", () => {
          if (isCurrent()) {
            setStage("ended");
            setMessage("Le canal d'écoute s'est terminé. Olivia peut avoir terminé son appel.");
          }
        });
        session.on?.("failed", () => {
          if (isCurrent()) {
            setStage("error");
            setMessage("Le canal audio WebRTC n'a pas pu être connecté.");
          }
        });
        try {
          // Receive-only: never request microphone access or transmit operator speech.
          session.answer({
            mediaConstraints: { audio: false, video: false },
            pcConfig: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
            rtcAnswerConstraints: { offerToReceiveAudio: true, offerToReceiveVideo: false },
          });
          // JsSIP creates the RTCPeerConnection during answer() for incoming calls.
          // Attach here as well as on "peerconnection", so the first remote track is not missed.
          attachAudio();
        } catch {
          if (isCurrent()) {
            setStage("error");
            setMessage("Le navigateur n'a pas pu ouvrir l'écoute audio.");
          }
        }
      });

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const timeout = window.setTimeout(() => finish(new Error("Le poste WebRTC ne répond pas. Vérifiez la connexion téléphonique.")), 15000);
        const finish = (error?: Error) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          if (error) reject(error);
          else resolve();
        };
        ua.on("registered", () => finish());
        ua.on("registrationFailed", () => finish(new Error("Enregistrement WebRTC refusé. Vérifiez la ligne SIP.")));
        ua.on("disconnected", () => finish(new Error("Connexion WebRTC perdue.")));
        try { ua.start(); } catch { finish(new Error("Démarrage du poste WebRTC impossible.")); }
      });
      if (!isCurrent()) return;

      setStage("calling");
      // Exactly one outbound AI call; failed requests are not silently retried.
      const launched = await call({ data: { id: prospect.id } });
      if (!isCurrent()) return;
      if (!launched.ok) throw new Error(launched.message || "Olivia n'a pas pu appeler ce prospect.");
      setCallStarted(true);
      onCallStarted?.();
      setStage("dialing");
      setMessage("Olivia appelle. L'écoute se connectera lorsque le prospect décrochera.");

      let tries = 0;
      const poll = async () => {
        if (!isCurrent()) return;
        const result = await requestMonitor({ data: { prospectId: prospect.id } }).catch(() => null);
        if (!isCurrent()) return;
        if (!result?.ok) {
          setStage("error");
          setMessage(result?.message || "La passerelle d'écoute ne répond pas.");
          return;
        }

        const status = result.status;
        if (status === "dialing") setStage("dialing");
        else if (status === "ringing") setStage("ringing");
        else if (status === "connected") {
          // Only the browser successfully playing an audio track counts as connected.
          setStage(audioPlayingRef.current ? "connected" : "ringing");
        } else if (status === "voicemail") setStage("voicemail");
        else if (["answered", "transferred", "ended", "phone_off", "unreachable", "busy", "rejected", "no_answer"].includes(status)) {
          setStage("ended");
          setMessage(result.message || "Appel terminé.");
          return;
        } else if (status === "waiting") setStage("dialing");
        if (result.message && !(receivedAudioRef.current && status === "connected")) setMessage(result.message);
        if (++tries >= 120) {
          setStage("error");
          setMessage("L'écoute a expiré. Vérifiez l'état de la ligne.");
          return;
        }
        pollingRef.current = window.setTimeout(() => { void poll(); }, 1000);
      };
      void poll();
    } catch (error) {
      if (!isCurrent()) return;
      setStage("error");
      setMessage(error instanceof Error ? error.message : "Écoute indisponible.");
      // Clean up the monitor only. Once dialed, never hang up Olivia's prospect call here.
      stopListening();
    } finally {
      if (isCurrent()) busyRef.current = false;
    }
  };

  const stop = () => {
    stopListening();
    setStage("stopped");
    setMessage(callStarted ? "L'écoute est arrêtée. L'appel d'Olivia n'a pas été interrompu." : "Aucun appel lancé.");
  };

  const activateAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    void audio.play().then(() => {
      audioPlayingRef.current = true;
      setStage("connected");
      setAudioBlocked(false);
      setMessage("Vous écoutez Olivia et le prospect, sans pouvoir intervenir.");
    }).catch(() => setMessage("Le navigateur bloque toujours le son. Vérifiez les autorisations audio."));
  };

  return (
    <Dialog open={Boolean(prospect)} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Headphones className="h-5 w-5" /> Olivia — écoute en direct</DialogTitle>
          <DialogDescription>
            {prospect?.company_name} · {prospect?.phone}
          </DialogDescription>
        </DialogHeader>
        <audio ref={audioRef} autoPlay playsInline className="hidden" />
        <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
          <p className="text-sm font-semibold" role="status" aria-live="polite">{LABELS[stage]}</p>
          {message && <p className="text-sm text-muted-foreground">{message}</p>}
          {stage === "idle" && (
            <p className="text-xs text-muted-foreground">
              Votre micro restera désactivé. L'appel sera lancé uniquement après votre confirmation.
            </p>
          )}
          {stage === "connected" && (
            <div className="flex items-center gap-2 text-sm"><Headphones className="h-4 w-4" /> Écoute seule : vous ne parlez pas au prospect.</div>
          )}
          {["preparing", "calling", "dialing", "ringing"].includes(stage) && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Veuillez patienter…</div>
          )}
          {audioBlocked && (
            <Button type="button" variant="outline" size="sm" onClick={activateAudio}>
              <Volume2 className="mr-2 h-4 w-4" /> Activer le son
            </Button>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          {stage === "idle" && (
            <Button type="button" onClick={() => void start()}>
              <PhoneCall className="mr-2 h-4 w-4" /> Appeler avec Olivia et écouter
            </Button>
          )}
          {["preparing", "calling", "dialing", "ringing", "connected", "voicemail"].includes(stage) && (
            <Button type="button" variant="outline" onClick={stop}>
              <PhoneOff className="mr-2 h-4 w-4" /> Arrêter l'écoute
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={close}>Fermer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
