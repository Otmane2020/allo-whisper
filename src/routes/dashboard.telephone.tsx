import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  History,
  PhoneCall,
  PhoneForwarded,
  PhoneIncoming,
  PhoneOutgoing,
  RefreshCw,
  Settings2,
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
import { CallReportCard } from "@/components/dashboard/call-report-card";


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

  const serviceNumber = lineActivation.data?.lineNumber || gateway.data?.ovhNumber || "";
  const publicNumber = lineActivation.data?.displayNumber || serviceNumber;
  const keepsCurrentNumber = lineActivation.data?.numberMode === "keep";
  const lineReady = Boolean(lineActivation.data?.lineReady || serviceNumber);
  const heartbeat = gateway.data?.heartbeat;
  const heartbeatAge = heartbeat
    ? Date.now() - new Date(heartbeat.updatedAt).getTime()
    : Number.POSITIVE_INFINITY;
  const heartbeatFresh = heartbeatAge < 180000;
  const connected = Boolean(
    lineReady && heartbeat && heartbeatFresh && heartbeat.asteriskOk && heartbeat.ovhRegistered,
  );
  const connectionIssue = !heartbeat
    ? "La connexion de votre ligne est encore en cours de préparation."
    : !heartbeatFresh
      ? "La connexion de votre ligne doit être rétablie avant de lancer un nouvel appel test."
      : !heartbeat.asteriskOk || !heartbeat.ovhRegistered
        ? "Votre ligne est attribuée, mais sa connexion téléphonique n'est pas encore prête."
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
          {lineReady && publicNumber ? (
            <span className="rounded-full border bg-card px-3 py-1 text-sm font-medium">
              {publicNumber}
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
            Ma ligne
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
                disabled={!connected || calling || phone.trim().length < 6}
              >
                <PhoneOutgoing className="mr-2 h-4 w-4" />
                {calling ? "Appel en cours…" : "M'appeler maintenant"}
              </Button>
            </div>

            {!connected ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-medium">Ligne pas encore prête pour les tests</p>
                <p className="mt-1">{connectionIssue}</p>
                <p className="mt-1 text-amber-800/80">
                  Vous n'avez aucune configuration technique à faire ici. Le bouton de rappel
                  s'activera dès que la ligne sera disponible.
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
                Appelez directement{" "}
                <span className="font-semibold text-foreground">{serviceNumber}</span>{" "}
                depuis votre mobile.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Attendez le statut « Ligne prête » avant de tester l'appel entrant.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <h3 className="font-display font-semibold">Avant le test</h3>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li>1. Vérifiez le message d'accueil dans « Mon agent ».</li>
                <li>2. Vérifiez que le statut indique « Ligne prête ».</li>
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
                Le compte rendu est disponible après chaque appel terminé. Les transcriptions restent repliées.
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

                  <CallReportCard report={row.report} />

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
              <h2 className="font-display text-xl font-semibold">Ma ligne téléphonique</h2>
              <Badge variant={connected ? "default" : "secondary"} className="ml-auto">
                {connected ? "Ligne prête" : "Connexion en cours"}
              </Badge>
            </div>

            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Numéro présenté à vos clients</dt>
                <dd className="mt-1 font-semibold">{publicNumber}</dd>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Statut</dt>
                <dd className="mt-1 font-semibold">{connected ? "Prête à recevoir des appels" : "Connexion en cours"}</dd>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Configuration choisie</dt>
                <dd className="mt-1 font-semibold">
                  {lineActivation.data?.numberMode === "keep"
                    ? "Numéro actuel conservé"
                    : "Nouveau numéro AlloClient"}
                </dd>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4">
                <dt className="text-muted-foreground">Gestion technique</dt>
                <dd className="mt-1 font-medium">
                  {keepsCurrentNumber ? "Ligne gérée par AlloClient · renvoi chez votre opérateur" : "Gérée par AlloClient"}
                </dd>
              </div>
            </dl>

            {keepsCurrentNumber && serviceNumber ? (
              <div className="mt-5 rounded-2xl border border-primary/20 bg-primary/5 p-5">
                <div className="flex items-start gap-3">
                  <PhoneForwarded className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold">
                      Renvoyez maintenant votre numéro actuel vers AlloClient
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Vos clients continuent d'appeler{" "}
                      <span className="font-semibold text-foreground">
                        {lineActivation.data?.existingNumber || publicNumber}
                      </span>
                      . Dans les réglages de votre standard ou de votre opérateur, activez le renvoi
                      d'appel vers le numéro AlloClient ci-dessous.
                    </p>

                    <div className="mt-4 rounded-xl border bg-background p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Numéro de destination du renvoi
                      </p>
                      <p className="mt-1 font-display text-2xl font-bold">{serviceNumber}</p>
                    </div>

                    <ol className="mt-4 space-y-2 text-sm text-muted-foreground">
                      <li>1. Ouvrez les réglages de renvoi d'appel de votre ligne actuelle.</li>
                      <li>2. Renvoyez les appels vers {serviceNumber}.</li>
                      <li>3. Appelez votre numéro habituel depuis un mobile pour vérifier que votre agent répond.</li>
                    </ol>
                  </div>
                </div>
              </div>
            ) : null}

            {lastCallAt ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Dernier appel enregistré le {new Date(lastCallAt).toLocaleString("fr-FR")}.
              </p>
            ) : null}

            {!connected ? (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Votre numéro est attribué mais la connexion n'est pas encore finalisée. Les tests
                seront activés automatiquement dès que la ligne sera prête.
              </p>
            ) : null}
          </section>
        </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
