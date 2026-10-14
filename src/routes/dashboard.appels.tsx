import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Mic2, PhoneOutgoing, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CallReportCard } from "@/components/dashboard/call-report-card";
import { listLiveCalls } from "@/lib/calls.functions";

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
