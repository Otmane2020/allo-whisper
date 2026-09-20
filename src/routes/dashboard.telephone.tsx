import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Copy,
  History,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  RefreshCw,
  Server,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listLiveCalls } from "@/lib/calls.functions";
import { getGatewayStatus, requestTestCall } from "@/lib/gateway.functions";
import { getLineActivationState } from "@/lib/telephony.functions";
import { LineActivationPanel } from "@/components/dashboard/line-activation-panel";

const GATEWAY_URL = "https://allo-whisper.lovable.app/api/public/voice-events";

export const Route = createFileRoute("/dashboard/telephone")({
  validateSearch: (search: Record<string, unknown>): { activation?: string } => ({
    ...(search["activation"] === "1" ? { activation: "1" } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Téléphonie — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Testez votre agent, consultez vos appels et vérifiez la configuration de votre ligne téléphonique AlloClient.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: PhonePage,
});

function cleanEncoding(value: string) {
  return value
    .replaceAll("raccrochÃ©", "raccroché")
    .replaceAll("Ã©", "é")
    .replaceAll("Ã¨", "è")
    .replaceAll("Ãª", "ê")
    .replaceAll("Ã ", "à")
    .replaceAll("Ã§", "ç");
}

function PhonePage() {
  const { activation } = Route.useSearch();
  const fetchCalls = useServerFn(listLiveCalls);
  const fetchStatus = useServerFn(getGatewayStatus);
  const fetchLineActivation = useServerFn(getLineActivationState);
  const runTestCall = useServerFn(requestTestCall);

  const [phone, setPhone] = useState("");
  const [calling, setCalling] = useState(false);

  const gateway = useQuery({
    queryKey: ["gateway-status"],
    queryFn: () => fetchStatus({ data: undefined }),
    refetchInterval: 15000,
  });

  const lineActivation = useQuery({
    queryKey: ["line-activation-state"],
    queryFn: () => fetchLineActivation(),
    refetchInterval: 30000,
  });

  const calls = useQuery({
    queryKey: ["live-calls"],
    queryFn: () => fetchCalls({ data: undefined }),
    refetchInterval: 10000,
  });

  const number = lineActivation.data?.lineNumber || gateway.data?.ovhNumber || "";
  const lineReady = Boolean(lineActivation.data?.lineReady || gateway.data?.ovhNumber);
  const heartbeat = gateway.data?.heartbeat;
  const heartbeatAge = heartbeat
    ? Date.now() - new Date(heartbeat.updatedAt).getTime()
    : Number.POSITIVE_INFINITY;
  const heartbeatFresh = heartbeatAge < 180000;
  const connected = Boolean(
    lineReady && heartbeat && heartbeatFresh && heartbeat.asteriskOk && heartbeat.ovhRegistered,
  );
  const connectionIssue = !heartbeat
    ? "Aucun signal n'a encore été reçu de la passerelle."
    : !heartbeatFresh
      ? `Le dernier signal date de ${new Date(heartbeat.updatedAt).toLocaleString("fr-FR")}. La passerelle semble arrêtée ou ne parvient plus à joindre AlloClient.`
      : !heartbeat.asteriskOk
        ? "La passerelle répond, mais sa connexion à Asterisk est interrompue."
        : !heartbeat.ovhRegistered
          ? "Asterisk répond, mais la ligne OVH n'est plus enregistrée auprès du serveur SIP."
          : null;
  const rows = calls.data?.ok ? calls.data.calls : [];
  const lastCallAt = rows[0]?.startedAt ?? null;

  const provisioningStatus = lineActivation.data?.provisioningStatus ?? "not_requested";
  const lineStatusLabel = lineReady
    ? connected
      ? "Ligne prête"
      : "Connexion en cours"
    : !lineActivation.data?.subscriptionEligible
      ? "Forfait requis"
      : provisioningStatus === "requested"
        ? "Demande reçue"
        : provisioningStatus === "provisioning"
          ? "Ligne en préparation"
          : provisioningStatus === "action_required"
            ? "Action requise"
            : "Ligne à activer";

  const onTestCall = async () => {
    if (phone.trim().length < 6) return;
    setCalling(true);
    try {
      const result = await runTestCall({ data: { phone } });
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    } catch {
      toast.error("Impossible de lancer l'appel test.");
    } finally {
      setCalling(false);
    }
  };

  const copyGatewayUrl = async () => {
    try {
      await navigator.clipboard.writeText(GATEWAY_URL);
      toast.success("URL du webhook copiée.");
    } catch {
      toast.error("Copie impossible.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Téléphonie</p>
          <h1 className="mt-1 font-display text-3xl font-bold">Votre ligne et vos appels</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Activez d'abord votre ligne, puis testez l'agent et consultez l'historique des appels
            depuis le même espace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={connected ? "default" : "secondary"}>{lineStatusLabel}</Badge>
          {lineReady && number ? (
            <span className="rounded-full border bg-card px-3 py-1 text-sm font-medium">
              {number}
            </span>
          ) : null}
        </div>
      </header>

      {!lineReady ? (
        <LineActivationPanel
          state={lineActivation.data}
          loading={lineActivation.isPending}
          justPaid={activation === "1"}
          onChanged={async () => {
            await lineActivation.refetch();
            await gateway.refetch();
          }}
        />
      ) : (
        <Tabs defaultValue="test" className="space-y-5">
        <TabsList className="grid h-auto w-full grid-cols-3 rounded-xl p-1 sm:w-fit sm:min-w-[520px]">
          <TabsTrigger value="test" className="gap-2 py-2.5">
            <PhoneOutgoing className="h-4 w-4" />
            Tester
          </TabsTrigger>
          <TabsTrigger value="calls" className="gap-2 py-2.5">
            <History className="h-4 w-4" />
            Appels
          </TabsTrigger>
          <TabsTrigger value="line" className="gap-2 py-2.5">
            <Settings2 className="h-4 w-4" />
            Ligne & passerelle
          </TabsTrigger>
        </TabsList>

        <TabsContent value="test" className="space-y-5">
          <section className="rounded-3xl border bg-card p-5 shadow-sm sm:p-7">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                <PhoneOutgoing className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold">M'appeler maintenant</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Saisissez votre mobile. AlloClient vous rappelle via votre ligne téléphonique et
                  vous pouvez parler à l'agent comme un client.
                </p>
              </div>
            </div>

            <div className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row">
              <Input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="06 12 34 56 78"
                className="h-11 sm:flex-1"
              />
              <Button
                className="h-11"
                onClick={() => void onTestCall()}
                disabled={calling || phone.trim().length < 6}
              >
                <PhoneOutgoing className="mr-2 h-4 w-4" />
                {calling ? "Appel en cours…" : "M'appeler maintenant"}
              </Button>
            </div>

            {!connected ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-medium">Passerelle à vérifier</p>
                <p className="mt-1">{connectionIssue}</p>
                <p className="mt-1 text-amber-800/80">
                  Le rappel reste accessible, mais il peut échouer tant que ce point n'est pas
                  rétabli.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                La passerelle est active. Le rappel devrait démarrer en quelques secondes.
              </p>
            )}
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-2">
                <PhoneIncoming className="h-5 w-5 text-primary" />
                <h3 className="font-display font-semibold">Tester en appelant vous-même</h3>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Appelez directement <span className="font-semibold text-foreground">{number}</span>{" "}
                depuis votre mobile.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Évitez d'enregistrer simultanément cette ligne dans Linphone : il peut prendre
                l'appel à la place de l'agent.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <h3 className="font-display font-semibold">Avant le test</h3>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li>1. Vérifiez le message d'accueil dans « Mon agent ».</li>
                <li>2. Vérifiez que la ligne et la passerelle sont prêtes.</li>
                <li>3. Lancez le rappel ou composez directement le numéro.</li>
              </ol>
            </div>
          </section>
        </TabsContent>

        <TabsContent value="calls" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">Historique des appels</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Les transcriptions sont repliées par défaut pour garder la page lisible.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void calls.refetch()}
              disabled={calls.isFetching}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${calls.isFetching ? "animate-spin" : ""}`} />
              Actualiser
            </Button>
          </div>

          {rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
              Aucun appel enregistré pour l'instant.
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((row) => (
                <article key={row.callSid} className="rounded-2xl border bg-card p-5 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{row.from}</span>
                    <span className="text-sm text-muted-foreground">→ {row.to}</span>
                    <Badge variant="secondary">
                      {row.direction === "outbound" ? "Sortant" : "Entrant"}
                    </Badge>
                    <Badge variant={row.status === "termine" ? "secondary" : "default"}>
                      {row.status === "termine" ? "Terminé" : row.status}
                    </Badge>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {new Date(row.startedAt).toLocaleString("fr-FR")}
                      {row.durationSeconds ? ` · ${row.durationSeconds}s` : ""}
                    </span>
                  </div>

                  {row.summary ? (
                    <p className="mt-3 text-sm text-muted-foreground">
                      {cleanEncoding(row.summary)}
                    </p>
                  ) : null}

                  {row.transcript.length > 0 ? (
                    <details className="mt-4 rounded-xl border bg-secondary/35">
                      <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
                        Voir la transcription · {row.transcript.length} échanges
                      </summary>
                      <div className="space-y-2 border-t px-4 py-4 text-sm">
                        {row.transcript.map((line, index) => (
                          <p key={`${row.callSid}-${index}`}>
                            <span className="font-medium">
                              {line.role === "caller" ? "Client" : "Agent"} :{" "}
                            </span>
                            {cleanEncoding(line.content)}
                          </p>
                        ))}
                      </div>
                    </details>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Aucune transcription disponible pour cet appel.
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="line" className="space-y-5">
          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <PhoneCall className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-semibold">Votre ligne téléphonique</h2>
              <Badge variant={connected ? "default" : "secondary"} className="ml-auto">
                {connected ? "Passerelle active" : "Signal incomplet"}
              </Badge>
            </div>

            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Numéro affiché aux clients</dt>
                <dd className="mt-1 font-semibold">{number}</dd>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Serveur SIP</dt>
                <dd className="mt-1 font-medium">Configuré sur votre VPS</dd>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Identifiant SIP</dt>
                <dd className="mt-1 font-medium">Conservé sur votre VPS</dd>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Mot de passe SIP</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  Jamais affiché dans AlloClient
                </dd>
              </div>
            </dl>

            {lastCallAt ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Dernier appel enregistré le {new Date(lastCallAt).toLocaleString("fr-FR")}.
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <Server className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-semibold">Connexion de la passerelle</h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Chaîne technique : ligne téléphonique → passerelle vocale → agent IA → AlloClient.
            </p>

            <div className="mt-4 rounded-xl bg-secondary/50 p-4">
              <p className="text-sm font-medium">Webhook des événements</p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="min-w-0 flex-1 break-all text-xs">{GATEWAY_URL}</code>
                <Button variant="outline" size="sm" onClick={() => void copyGatewayUrl()}>
                  <Copy className="mr-2 h-4 w-4" />
                  Copier
                </Button>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Les appels de la passerelle utilisent un secret serveur. Les événements acceptés sont
              call_started, message et call_ended.
            </p>

            <div className="mt-5">
              <Button asChild variant="outline">
                <Link to="/dashboard/passerelle">
                  Ouvrir les diagnostics avancés
                  <Activity className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </section>
        </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
