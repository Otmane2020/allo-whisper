import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { PhoneOutgoing, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getTwilioNumbers, listLiveCalls, startTestCall } from "@/lib/twilio.functions";

export const Route = createFileRoute("/dashboard/telephone")({
  head: () => ({
    meta: [
      { title: "Téléphonie en direct — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Lancez un appel test sur votre téléphone et consultez les appels réels traités par l'agent vocal AlloClient : numéro, durée, transcription et statut.",
      },
      { property: "og:title", content: "Téléphonie en direct — AlloClient" },
      {
        property: "og:description",
        content: "Appel test sur votre téléphone, transcriptions et statuts des appels réels.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PhonePage,
});

function PhonePage() {
  const call = useServerFn(startTestCall);
  const fetchCalls = useServerFn(listLiveCalls);
  const fetchNumbers = useServerFn(getTwilioNumbers);
  const [number, setNumber] = useState("");
  const [sending, setSending] = useState(false);

  const calls = useQuery({
    queryKey: ["live-calls"],
    queryFn: () => fetchCalls({ data: undefined }),
    refetchInterval: 10000,
  });

  const numbers = useQuery({
    queryKey: ["twilio-numbers"],
    queryFn: () => fetchNumbers({ data: undefined }),
  });

  async function launch() {
    if (!number.trim()) {
      toast.error("Indiquez le numéro à appeler.");
      return;
    }
    setSending(true);
    try {
      const result = await call({ data: { to: number.trim() } });
      if (result.ok) {
        toast.success(result.message);
        void calls.refetch();
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("L'appel n'a pas pu être lancé.");
    } finally {
      setSending(false);
    }
  }

  const rows = calls.data?.ok ? calls.data.calls : [];
  const twilioNumbers = numbers.data?.ok ? numbers.data.numbers : [];
  const hasPurchasedNumber = twilioNumbers.some((n) => !n.friendly.toLowerCase().includes("trial"));
  const trialNumber = twilioNumbers.find((n) => n.friendly.toLowerCase().includes("trial"));

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl">Téléphonie en direct</h1>
        <p className="max-w-2xl text-muted-foreground">
          Emma répond au téléphone, écoute le client, interroge le modèle et répond à voix haute. Lancez un
          appel sur votre téléphone pour l'entendre.
        </p>
      </header>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <h2 className="font-display text-xl">Tester sur mon téléphone</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Numéro au format 07XXXXXXXX ou +337XXXXXXXX. En compte d'essai, le numéro doit être vérifié chez
          l'opérateur.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Input
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            placeholder="07 59 70 37 78"
            className="sm:max-w-xs"
          />
          <Button onClick={() => void launch()} disabled={sending}>
            <PhoneOutgoing className="mr-2 size-4" />
            {sending ? "Appel en cours…" : "Tester sur mon téléphone"}
          </Button>
        </div>

        {!numbers.isLoading && numbers.data?.ok ? (
          <div className="mt-4 rounded-xl bg-secondary/50 p-4 text-sm">
            {twilioNumbers.length === 0 ? (
              <p className="text-muted-foreground">
                Aucun numéro Twilio acheté sur ce compte. Le bouton ci-dessus utilisera le numéro d'essai par
                défaut (+49 158 88620339). En compte d'essai, Twilio autorise souvent les appels sortants via
                la console « Try it out » uniquement.
              </p>
            ) : (
              <div className="space-y-1 text-muted-foreground">
                <p>Numéros Twilio détectés :</p>
                <ul className="list-disc pl-4">
                  {twilioNumbers.map((n) => (
                    <li key={n.sid}>
                      {n.number} ({n.friendly})
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!hasPurchasedNumber && trialNumber ? (
              <p className="mt-2 text-muted-foreground">
                Ce compte est en mode essai. Pour entendre Emma dès maintenant, testez depuis la console Twilio
                « Try out Voice » → onglet Custom → URL :{" "}
                <code className="rounded bg-background px-1 py-0.5 text-xs">
                  https://allo-whisper.lovable.app/api/public/twilio-voice
                </code>
                . Pour activer le bouton, passez un compte payant ou ajoutez un numéro français acheté sur
                Twilio.
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {numbers.data && !numbers.data.ok ? (
        <div className="rounded-2xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
          Diagnostic Twilio : {numbers.data.message}
        </div>
      ) : null}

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
            Aucun appel enregistré pour l'instant. Lancez un appel test ci-dessus, ou appelez votre numéro
            branché sur AlloClient.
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
