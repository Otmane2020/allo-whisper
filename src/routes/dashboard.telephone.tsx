import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Copy, PhoneCall, RefreshCw, Server, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listLiveCalls } from "@/lib/calls.functions";
import { getGatewayStatus } from "@/lib/gateway.functions";

const GATEWAY_URL = "https://allo-whisper.lovable.app/api/public/voice-events";

export const Route = createFileRoute("/dashboard/telephone")({
  head: () => ({
    meta: [
      { title: "Téléphonie en direct — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Votre ligne OVH SIP 01 85 09 91 15 branchée sur l'agent vocal AlloClient : passerelle Asterisk, Deepgram, transcriptions et historique des appels.",
      },
      { property: "og:title", content: "Téléphonie en direct — AlloClient" },
      {
        property: "og:description",
        content: "Ligne OVH SIP, passerelle vocale et historique des appels traités par l'agent.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PhonePage,
});

function PhonePage() {
  const fetchCalls = useServerFn(listLiveCalls);
  const fetchStatus = useServerFn(getGatewayStatus);
  const gateway = useQuery({
    queryKey: ["gateway-status"],
    queryFn: () => fetchStatus({ data: undefined }),
    refetchInterval: 15000,
  });
  const number = gateway.data?.ovhNumber || "Aucune ligne configurée";
  const heartbeat = gateway.data?.heartbeat;
  const connected = Boolean(
    heartbeat &&
    Date.now() - new Date(heartbeat.updatedAt).getTime() < 180000 &&
    heartbeat.asteriskOk &&
    heartbeat.ovhRegistered,
  );

  const calls = useQuery({
    queryKey: ["live-calls"],
    queryFn: () => fetchCalls({ data: undefined }),
    refetchInterval: 10000,
  });

  const rows = calls.data?.ok ? calls.data.calls : [];
  const lastCallAt = rows[0]?.startedAt ?? null;

  const copyGatewayUrl = async () => {
    try {
      await navigator.clipboard.writeText(GATEWAY_URL);
      toast.success("URL du webhook copiée.");
    } catch {
      toast.error("Copie impossible, sélectionnez l'URL manuellement.");
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl">Téléphonie en direct</h1>
        <p className="max-w-2xl text-muted-foreground">
          Votre ligne OVH reçoit les appels, la passerelle vocale les transmet à l'agent, et
          AlloClient garde la transcription et l'historique de chaque conversation.
        </p>
      </header>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <PhoneCall className="size-5 text-primary" />
          <h2 className="font-display text-xl">Votre ligne OVH SIP</h2>
          <Badge variant={connected ? "default" : "secondary"} className="ml-auto">
            {connected ? "Passerelle active" : "En attente de la passerelle"}
          </Badge>
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-secondary/50 p-4">
            <dt className="text-muted-foreground">Numéro affiché aux clients</dt>
            <dd className="mt-1 font-medium">{number}</dd>
          </div>
          <div className="rounded-xl bg-secondary/50 p-4">
            <dt className="text-muted-foreground">Serveur SIP</dt>
            <dd className="mt-1 font-medium">Configuré sur votre VPS selon votre ligne OVH</dd>
          </div>
          <div className="rounded-xl bg-secondary/50 p-4">
            <dt className="text-muted-foreground">Identifiant SIP</dt>
            <dd className="mt-1 font-medium">Conservé sur votre VPS</dd>
          </div>
          <div className="rounded-xl bg-secondary/50 p-4">
            <dt className="text-muted-foreground">Mot de passe SIP</dt>
            <dd className="mt-1 flex items-center gap-2 font-medium">
              <ShieldCheck className="size-4 text-primary" />
              Jamais stocké ici — il reste sur votre serveur.
            </dd>
          </div>
        </dl>
        {lastCallAt ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Dernier appel reçu le {new Date(lastCallAt).toLocaleString("fr-FR")}.
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Smartphone className="size-5 text-primary" />
          <h2 className="font-display text-xl">Tester votre agent téléphonique</h2>
        </div>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Enregistrez votre accueil dans Configuration de l'agent.</li>
          <li>Ouvrez Passerelle vocale et vérifiez Asterisk et OVH.</li>
          <li>Utilisez « M'appeler maintenant », ou appelez le {number} depuis votre mobile.</li>
          <li>
            N'enregistrez pas simultanément cette ligne dans Linphone : il pourrait recevoir l'appel
            à la place de l'agent.
          </li>
        </ol>
      </section>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Server className="size-5 text-primary" />
          <h2 className="font-display text-xl">Brancher la passerelle vocale</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Sur votre VPS, Asterisk reçoit la ligne OVH, un service Node.js envoie l'audio à Deepgram
          Voice Agent, puis notifie AlloClient à chaque étape de l'appel :
        </p>
        <p className="mt-3 rounded-xl bg-secondary/50 p-4 text-sm font-medium">
          Appel entrant → OVH SIP → Asterisk (VPS) → Deepgram Voice Agent → AlloClient
          (transcription et historique)
        </p>
        <div className="mt-4 space-y-3 text-sm">
          <div>
            <p className="font-medium">URL du webhook (POST JSON)</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <code className="rounded bg-secondary px-2 py-1 text-xs break-all">
                {GATEWAY_URL}
              </code>
              <Button variant="outline" size="sm" onClick={() => void copyGatewayUrl()}>
                <Copy className="mr-2 size-4" />
                Copier
              </Button>
            </div>
          </div>
          <p className="text-muted-foreground">
            Chaque requête doit porter l'en-tête{" "}
            <code className="rounded bg-secondary px-1 py-0.5 text-xs">
              Authorization: Bearer …
            </code>{" "}
            avec le secret partagé de la passerelle (événements acceptés :{" "}
            <code className="rounded bg-secondary px-1 py-0.5 text-xs">call_started</code>,{" "}
            <code className="rounded bg-secondary px-1 py-0.5 text-xs">message</code>,{" "}
            <code className="rounded bg-secondary px-1 py-0.5 text-xs">call_ended</code>).
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl">Appels réels</h2>
          <Button variant="outline" size="sm" onClick={() => void calls.refetch()}>
            <RefreshCw className="mr-2 size-4" />
            Actualiser
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
            Aucun appel enregistré pour l'instant. Faites le test Linphone ci-dessus, puis branchez
            la passerelle : chaque appel apparaîtra ici avec sa transcription.
          </p>
        ) : (
          <ul className="space-y-4">
            {rows.map((row) => (
              <li key={row.callSid} className="rounded-2xl border bg-card p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-medium">{row.from}</span>
                  <span className="text-sm text-muted-foreground">vers {row.to}</span>
                  <Badge variant="secondary">
                    {row.direction === "outbound" ? "Sortant" : "Entrant"}
                  </Badge>
                  <Badge>{row.status === "termine" ? "Terminé" : "En cours"}</Badge>
                  <span className="ml-auto text-sm text-muted-foreground">
                    {new Date(row.startedAt).toLocaleString("fr-FR")}
                    {row.durationSeconds ? ` · ${row.durationSeconds}s` : ""}
                  </span>
                </div>

                {row.summary ? (
                  <p className="mt-3 text-sm text-muted-foreground">Résumé : {row.summary}</p>
                ) : null}

                {row.transcript.length > 0 ? (
                  <div className="mt-4 space-y-2 rounded-xl bg-secondary/50 p-4 text-sm">
                    {row.transcript.map((line, index) => (
                      <p key={`${row.callSid}-${index}`}>
                        <span className="font-medium">
                          {line.role === "caller" ? "Client" : "Emma"} :{" "}
                        </span>
                        {line.content}
                      </p>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
