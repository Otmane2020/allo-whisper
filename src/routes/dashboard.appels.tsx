import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, Mic2, PhoneOutgoing, Save, Search, Send } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CallReportCard } from "@/components/dashboard/call-report-card";
import { listLiveCalls } from "@/lib/calls.functions";
import { getCallReportMailSettings, saveCallReportMailSettings, sendTestCallReportMail } from "@/lib/call-report-mail.functions";

export const Route = createFileRoute("/dashboard/appels")({
  validateSearch: (search: Record<string, unknown>): { appel?: string } =>
    typeof search["appel"] === "string" ? { appel: search["appel"] } : {},
  head: () => ({
    meta: [
      { title: "Journal d'appels — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Tous les appels reçus et passés par votre agent, avec la transcription complète, la durée et le résumé.",
      },
      { property: "og:title", content: "Journal d'appels — Espace client AlloClient" },
      { property: "og:description", content: "Appels réels de votre agent, transcriptions et résumés." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CallsPage,
});

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function formatDuration(seconds: number | null) {
  if (!seconds) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m} min ${String(s).padStart(2, "0")}`;
}


function CallReportMailPreferences() {
  const getSettings = useServerFn(getCallReportMailSettings);
  const saveSettings = useServerFn(saveCallReportMailSettings);
  const sendTest = useServerFn(sendTestCallReportMail);
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"off" | "per_call" | "daily">("off");
  const [additional, setAdditional] = useState("");
  const [dailyHour, setDailyHour] = useState(8);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");
  const [initialized, setInitialized] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["call-report-mail-settings"],
    queryFn: () => getSettings({ data: undefined }),
    staleTime: 30000,
  });
  useEffect(() => {
    if (!data || initialized) return;
    setMode(data.settings.mode);
    setAdditional(data.settings.recipients.join(", "));
    setDailyHour(data.settings.dailyHour);
    setInitialized(true);
  }, [data, initialized]);

  const recipients = additional.split(/[,;\n]/).map(value => value.trim()).filter(Boolean);
  const onSave = async () => {
    setSaving(true);
    setMessage("");
    try {
      const result = await saveSettings({ data: { mode, recipients, dailyHour } });
      setMessage(result.message);
      if (result.ok) await queryClient.invalidateQueries({ queryKey: ["call-report-mail-settings"] });
    } catch {
      setMessage("Enregistrement impossible. Vérifiez les adresses e-mail et réessayez.");
    } finally {
      setSaving(false);
    }
  };
  const onTest = async () => {
    setTesting(true);
    setMessage("");
    try {
      const result = await sendTest({ data: undefined });
      setMessage(result.message);
    } catch {
      setMessage("Test impossible : le service d'e-mail ou la configuration ne répond pas.");
    } finally {
      setTesting(false);
    }
  };
  const statusLabel = (status: string) =>
    status === "sent" ? "Envoyé" : status === "pending" ? "En attente"
    : status === "processing" ? "Traitement" : "Échec";

  return (
    <section className="mt-6 rounded-2xl border bg-card p-5 shadow-sm" aria-label="Envoi des comptes rendus par e-mail">
      <div className="flex items-center gap-2">
        <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 className="text-base font-semibold">Comptes rendus par e-mail</h2>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Retrouvez les actions confirmées, les éventuels échecs et les suites à donner.
        L'e-mail contient un résumé et un lien vers votre journal sécurisé, jamais la transcription intégrale.
      </p>
      {isLoading ? <p className="mt-4 text-sm">Chargement des préférences…</p> :
        error ? <p className="mt-4 text-sm text-destructive">Préférences indisponibles. Vérifiez la mise à jour de la base.</p> : (
        <>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-semibold">Fréquence d'envoi</span>
              <select value={mode} onChange={e => setMode(e.target.value as typeof mode)}
                className="h-10 w-full rounded-md border border-input bg-background px-3">
                <option value="off">Désactivé</option>
                <option value="per_call">Après chaque appel terminé</option>
                <option value="daily">Tableau quotidien des appels de la veille</option>
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-semibold">Envoi quotidien (heure de Paris)</span>
              <select value={dailyHour} onChange={e => setDailyHour(Number(e.target.value))}
                disabled={mode !== "daily"}
                className="h-10 w-full rounded-md border border-input bg-background px-3 disabled:opacity-50">
                {[7, 8, 9, 10, 12, 17, 19, 20].map(hour => (
                  <option value={hour} key={hour}>{String(hour).padStart(2, "0")}:00</option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-4 text-sm">
            <span className="font-semibold">Administrateur principal :</span>{" "}
            {data?.primaryEmail ?? "Adresse non renseignée dans le compte"}
          </p>
          <label className="mt-4 block space-y-2 text-sm">
            <span className="font-semibold">Autres administrateurs autorisés (facultatif)</span>
            <Input value={additional} onChange={e => setAdditional(e.target.value)}
              placeholder="direction@exemple.fr, sav@exemple.fr"
              autoComplete="off" />
            <span className="block text-xs text-muted-foreground">
              Jusqu'à cinq adresses supplémentaires, séparées par une virgule.
              Ajoutez uniquement des personnes autorisées à recevoir des informations clients.
            </span>
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm" disabled={saving || !data?.enabled} onClick={() => void onSave()}>
              <Save className="mr-2 h-4 w-4" />{saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
            <Button size="sm" variant="outline" disabled={testing || !data?.enabled} onClick={() => void onTest()}>
              <Send className="mr-2 h-4 w-4" />{testing ? "Envoi du test…" : "Envoyer un e-mail test"}
            </Button>
            {message && <span role="status" className="text-sm">{message}</span>}
          </div>
          {(data?.deliveries?.length ?? 0) > 0 && (
            <div className="mt-5 border-t pt-4">
              <h3 className="text-sm font-semibold">Derniers envois</h3>
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                {data?.deliveries?.slice(0, 5).map((delivery: any, index: number) => (
                  <div key={index} className="flex justify-between gap-3">
                    <span>{delivery.kind === "daily" ? "Récapitulatif quotidien" : "Compte rendu par appel"} · {formatDate(delivery.created_at)}</span>
                    <span className={delivery.status === "failed" ? "text-destructive" : ""}>{statusLabel(delivery.status)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function CallsPage() {
  const { appel } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(appel ?? null);

  const { data, isLoading } = useQuery({
    queryKey: ["live-calls"],
    queryFn: () => listLiveCalls(),
    refetchInterval: 15000,
  });

  const calls = data?.calls ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return calls;
    return calls.filter((call) =>
      [call.from, call.to, call.summary ?? "", ...call.transcript.map((t) => t.content)]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [calls, query]);

  const selected = calls.find((c) => c.callSid === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Journal d'appels</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {calls.length} appel{calls.length > 1 ? "s" : ""} enregistré{calls.length > 1 ? "s" : ""}
          </p>
        </div>
        <Button asChild size="sm" variant="outline" className="shrink-0">
          <Link to="/dashboard/telephone">
            <PhoneOutgoing className="mr-2 h-4 w-4" /> Lancer un appel test
          </Link>
        </Button>
      </header>

      <CallReportMailPreferences />

      <div className="relative mt-5 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Numéro, mot de la conversation…"
          className="pl-9"
          aria-label="Rechercher un appel"
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="space-y-3">
          {isLoading ? (
            <p className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">Chargement…</p>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border bg-card p-8 text-center">
              <p className="text-sm font-medium">Aucun appel pour le moment</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Dès que votre agent recevra ou passera un appel, il apparaîtra ici avec sa transcription.
              </p>
              <Button asChild size="sm" className="mt-4">
                <Link to="/dashboard/telephone">Tester sur mon téléphone</Link>
              </Button>
            </div>
          ) : (
            filtered.map((call) => (
              <button
                key={call.callSid}
                type="button"
                onClick={() => setSelectedId(call.callSid)}
                className={cn(
                  "w-full rounded-2xl border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/50",
                  selected?.callSid === call.callSid && "border-primary ring-2 ring-primary/15",
                )}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{call.from}</p>
                    <p className="truncate text-xs text-muted-foreground">vers {call.to}</p>
                  </div>
                  <Badge
                    className={cn(
                      "shrink-0 hover:bg-inherit",
                      call.status === "termine" ? "bg-primary/10 text-primary" : "bg-accent text-accent-foreground",
                    )}
                  >
                    {call.status === "termine" ? "Terminé" : "En cours"}
                  </Badge>
                </div>
                {call.summary ? <p className="mt-2 text-sm text-muted-foreground">{call.summary}</p> : null}
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{formatDate(call.startedAt)}</span>
                  <span>·</span>
                  <span>{formatDuration(call.durationSeconds)}</span>
                  <span>·</span>
                  <span>{call.direction === "outbound" ? "Sortant" : "Entrant"}</span>
                </div>
              </button>
            ))
          )}
        </section>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            {selected ? (
              <>
                <h2 className="font-display text-lg font-semibold">Détail de l'appel</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {selected.from} · {formatDate(selected.startedAt)} · {formatDuration(selected.durationSeconds)}
                </p>
                <CallReportCard report={selected.report} />
                {selected.voicemail ? (
                  <div className="mt-4 rounded-xl border bg-secondary/30 p-3">
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium"><Mic2 className="h-4 w-4" /> Message vocal · {formatDuration(selected.voicemail.durationSeconds)}</div>
                    <audio className="h-10 w-full" controls preload="none" src={selected.voicemail.url} />
                  </div>
                ) : null}
                <div className="mt-4 max-h-[22rem] space-y-3 overflow-y-auto pr-1">
                  {selected.transcript.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Transcription en cours…</p>
                  ) : (
                    selected.transcript.map((line, i) => (
                      <div
                        key={`${selected.callSid}-${i}`}
                        className={cn("flex", line.role === "assistant" ? "justify-start" : "justify-end")}
                      >
                        <div
                          className={cn(
                            "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm",
                            line.role === "assistant"
                              ? "rounded-tl-sm bg-secondary text-secondary-foreground"
                              : "rounded-tr-sm bg-primary text-primary-foreground",
                          )}
                        >
                          <p className="text-[10px] uppercase tracking-wide opacity-70">
                            {line.role === "assistant" ? "Agent" : "Client"}
                          </p>
                          <p className="mt-0.5">{line.content}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Sélectionnez un appel pour lire sa transcription.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
