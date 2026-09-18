import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Mic,
  PhoneCall,
  PhoneOutgoing,
  Radio,
  RefreshCw,
  Server,
  Square,
  XCircle,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getGatewayStatus, requestTestCall, testDeepgramVoice } from "@/lib/gateway.functions";

export const Route = createFileRoute("/dashboard/passerelle")({
  head: () => ({
    meta: [
      { title: "Passerelle vocale — Espace client AlloClient" },
      {
        name: "description",
        content:
          "État en direct de la passerelle vocale AlloClient : Asterisk, enregistrement OVH SIP, Deepgram, dernier appel et diagnostic détaillé.",
      },
      { property: "og:title", content: "Passerelle vocale — AlloClient" },
      {
        property: "og:description",
        content: "Supervision de la chaîne vocale OVH SIP → Asterisk → Deepgram → AlloClient.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GatewayPage,
});

function StatusCard({
  label,
  icon: Icon,
  state,
  detail,
}: {
  label: string;
  icon: typeof Server;
  state: "ok" | "ko" | "unknown";
  detail: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Icon className="h-4 w-4" /> {label}
        </span>
        {state === "ok" ? (
          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">En ligne</Badge>
        ) : state === "ko" ? (
          <Badge variant="destructive">Hors ligne</Badge>
        ) : (
          <Badge variant="secondary">Inconnu</Badge>
        )}
      </div>
      <p className="mt-3 text-sm">{detail}</p>
    </div>
  );
}

function GatewayPage() {
  const fetchStatus = useServerFn(getGatewayStatus);
  const runVoiceTest = useServerFn(testDeepgramVoice);

  const status = useQuery({
    queryKey: ["gateway-status"],
    queryFn: () => fetchStatus({ data: undefined }),
    refetchInterval: 15000,
  });

  const [recording, setRecording] = useState(false);
  const [testing, setTesting] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [calling, setCalling] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const runTestCall = useServerFn(requestTestCall);

  const onTestCall = async () => {
    setCalling(true);
    try {
      const result = await runTestCall({ data: { phone } });
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    } finally {
      setCalling(false);
    }
  };

  const data = status.data?.ok ? status.data : null;
  const heartbeat = data?.heartbeat ?? null;
  const heartbeatFresh =
    heartbeat !== null && Date.now() - new Date(heartbeat.updatedAt).getTime() < 3 * 60 * 1000;

  const asteriskState =
    heartbeat === null ? "unknown" : heartbeatFresh && heartbeat.asteriskOk ? "ok" : "ko";
  const ovhState =
    heartbeat === null ? "unknown" : heartbeatFresh && heartbeat.ovhRegistered ? "ok" : "ko";
  const deepgramState =
    heartbeat === null || (!heartbeat.deepgramOk && !heartbeat.lastCallId)
      ? "unknown"
      : heartbeatFresh && heartbeat.deepgramOk
        ? "ok"
        : "ko";
  const metrics = heartbeat?.diagnostics;
  const hasMetrics = Boolean(
    metrics?.["metrics_call_id"] && metrics["metrics_call_id"] === data?.lastCall?.callSid,
  );
  const formatLatency = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value)
      ? `${(value / 1000).toFixed(2)} s`
      : "Non mesuré";

  const onVoiceTest = async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 500) {
          toast.error("Enregistrement trop court. Parlez quelques secondes.");
          return;
        }
        setTesting(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
            reader.onerror = () => reject(new Error("lecture impossible"));
            reader.readAsDataURL(blob);
          });
          const result = await runVoiceTest({ data: { audio: base64, mimeType: blob.type } });
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          setTranscript(result.transcript);
          if (result.message) toast.info(result.message);
          if (result.audio) {
            const audio = new Audio(result.audio);
            void audio.play();
          }
          toast.success("Deepgram a répondu.");
        } finally {
          setTesting(false);
        }
      };
      recorder.start();
      setRecording(true);
      toast.info("Parlez, le test s'arrête automatiquement après 6 secondes.");
      setTimeout(() => {
        if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      }, 6000);
    } catch {
      toast.error("Micro inaccessible. Autorisez le microphone dans votre navigateur.");
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Passerelle vocale</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Chaîne OVH SIP → Asterisk → Deepgram → AlloClient. L'état est remonté par la passerelle
            toutes les minutes une fois celle-ci déployée sur votre serveur.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void status.refetch()}
          disabled={status.isFetching}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${status.isFetching ? "animate-spin" : ""}`} />
          Actualiser
        </Button>
      </div>

      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Qualité du dernier appel</h2>
        {hasMetrics ? (
          <dl className="mt-3 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Premier audio transmis</dt>
              <dd>{formatLatency(metrics?.["first_audio_sent_ms"])}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Réponse moyenne Deepgram</dt>
              <dd>{formatLatency(metrics?.["response_avg_ms"])}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Réponse lente (95e percentile)</dt>
              <dd>{formatLatency(metrics?.["response_p95_ms"])}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Interruptions détectées</dt>
              <dd>{metrics?.["interruptions"] ?? "Non mesuré"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">File audio maximale</dt>
              <dd>{formatLatency(metrics?.["audio_queue_max_ms"])}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Motif de fin</dt>
              <dd>{String(metrics?.["end_reason"] ?? "Non mesuré")}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm">
            Aucune mesure disponible pour cet appel. Faites un rappel après déploiement de la
            passerelle mise à jour.
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Le premier audio est mesuré depuis la prise en charge par Asterisk, hors sonnerie. Sa
          transmission ne garantit pas qu'il était audible sur le téléphone. Les réglages d'accueil
          et de voix enregistrés sont récupérés à chaque nouvel appel.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatusCard
          label="Asterisk"
          icon={Server}
          state={asteriskState}
          detail={
            heartbeat === null
              ? "En attente du premier signal de la passerelle."
              : heartbeatFresh
                ? heartbeat.asteriskOk
                  ? "Le serveur Asterisk répond à la passerelle."
                  : "La passerelle ne parvient plus à joindre Asterisk."
                : "Aucun signal depuis plus de 3 minutes : la passerelle semble arrêtée."
          }
        />
        <StatusCard
          label="Enregistrement OVH"
          icon={Radio}
          state={ovhState}
          detail={
            heartbeat === null
              ? "En attente du premier signal de la passerelle."
              : heartbeatFresh
                ? heartbeat.ovhRegistered
                  ? "La ligne OVH SIP est enregistrée : les appels entrants sont reçus."
                  : "La ligne OVH n'est pas enregistrée : vérifiez l'identifiant et le mot de passe SIP sur le serveur."
                : "Aucun signal depuis plus de 3 minutes : la passerelle semble arrêtée."
          }
        />
        <StatusCard
          label="Deepgram"
          icon={Activity}
          state={deepgramState}
          detail={
            heartbeat === null
              ? "En attente du premier signal de la passerelle."
              : heartbeatFresh
                ? heartbeat.deepgramOk
                  ? "La dernière session vocale Deepgram s'est déroulée normalement."
                  : !heartbeat.lastCallId
                    ? "En attente d'une première session vocale : aucun échec confirmé."
                    : "La dernière session n'a pas abouti. Consultez le diagnostic de l'appel ; cela ne prouve pas une clé API incorrecte."
                : "Aucun signal depuis plus de 3 minutes : la passerelle semble arrêtée."
          }
        />
      </div>

      {/* Dernier appel */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <PhoneCall className="h-5 w-5" /> Dernier appel
        </h2>
        {data?.lastCall ? (
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <p>
              <span className="text-muted-foreground">Appelant :</span> {data.lastCall.from}
            </p>
            <p>
              <span className="text-muted-foreground">Date :</span>{" "}
              {new Date(data.lastCall.startedAt).toLocaleString("fr-FR")}
            </p>
            <p>
              <span className="text-muted-foreground">Statut :</span> {data.lastCall.status}
            </p>
            <p>
              <span className="text-muted-foreground">Durée :</span>{" "}
              {data.lastCall.durationSeconds !== null ? `${data.lastCall.durationSeconds} s` : "—"}
            </p>
            {data.lastCall.summary ? (
              <p className="sm:col-span-2">
                <span className="text-muted-foreground">Résumé :</span> {data.lastCall.summary}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Aucun appel enregistré pour le moment. Les appels apparaîtront ici dès que la passerelle
            traitera un appel entrant.
          </p>
        )}
      </div>

      {/* Diagnostic */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Diagnostic détaillé</h2>
        <ul className="mt-3 space-y-3">
          {(data?.diagnostics ?? []).map((item) => (
            <li key={item.label} className="flex items-start gap-3 text-sm">
              {item.ok === true ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : item.ok === false ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              )}
              <div>
                <p className="font-medium">{item.label}</p>
                <p className="text-muted-foreground">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
          Branchement de la passerelle : webhook événements{" "}
          <code className="break-all">/api/public/voice-events</code>, identification{" "}
          <code className="break-all">/api/public/telephony/lookup</code>, configuration{" "}
          <code className="break-all">/api/telephony/config/{"{businessId}"}</code> — toutes
          protégées par le secret partagé VOICE_GATEWAY_SECRET.
        </p>
      </div>

      {/* Appel de test sortant */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <PhoneOutgoing className="h-5 w-5" /> Être rappelé par l'agent
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Saisissez votre numéro : la passerelle appelle votre téléphone via la ligne OVH, puis
          l'agent IA vous accueille comme un appelant classique. Pratique pour tester sans composer
          vous-même.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="07 12 34 56 78"
            className="w-56"
          />
          <Button onClick={() => void onTestCall()} disabled={calling || phone.trim().length < 6}>
            <PhoneOutgoing className="mr-2 h-4 w-4" />{" "}
            {calling ? "Appel en cours…" : "M'appeler maintenant"}
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Nécessite la passerelle en ligne (signal récent ci-dessus) et la ligne OVH enregistrée.
          L'appel sortant est facturé par votre opérateur SIP selon votre offre.
        </p>
      </div>

      {/* Test vocal Deepgram */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Mic className="h-5 w-5" /> Test vocal Deepgram
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Parlez quelques secondes : votre voix est transcrite par Deepgram, puis une réponse parlée
          vous est rejouée. Ce test fonctionne immédiatement, sans passerelle déployée.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => void onVoiceTest()} disabled={testing}>
            {recording ? (
              <>
                <Square className="mr-2 h-4 w-4" /> Arrêter l'enregistrement
              </>
            ) : (
              <>
                <Mic className="mr-2 h-4 w-4" />{" "}
                {testing ? "Analyse en cours…" : "Parler à Deepgram"}
              </>
            )}
          </Button>
          {recording ? <Badge variant="destructive">Enregistrement…</Badge> : null}
          {testing ? <Badge variant="secondary">Transcription + synthèse…</Badge> : null}
        </div>
        {transcript !== null ? (
          <p className="mt-4 rounded-xl bg-muted/60 p-3 text-sm">
            <span className="font-medium">Transcription :</span>{" "}
            {transcript || "（aucune parole détectée）"}
          </p>
        ) : null}
      </div>
    </div>
  );
}
