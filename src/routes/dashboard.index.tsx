import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, PhoneCall, PhoneForwarded, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listLiveCalls } from "@/lib/twilio.functions";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({
    meta: [
      { title: "Vue d'ensemble — Espace client AlloClient" },
      {
        name: "description",
        content: "Vos appels traités, leur durée et les transcriptions de votre agent téléphonique.",
      },
      { property: "og:title", content: "Vue d'ensemble — Espace client AlloClient" },
      { property: "og:description", content: "Le tableau de bord de votre agent téléphonique." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardHome,
});

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function DashboardHome() {
  const { data, isLoading } = useQuery({
    queryKey: ["live-calls"],
    queryFn: () => listLiveCalls(),
    refetchInterval: 15000,
  });

  const calls = data?.calls ?? [];
  const finished = calls.filter((c) => c.status === "termine");
  const totalSeconds = calls.reduce((sum, c) => sum + (c.durationSeconds ?? 0), 0);
  const minutes = Math.round(totalSeconds / 60);
  const recent = calls.slice(0, 5);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Vue d'ensemble</h1>
          <p className="mt-1 text-sm text-muted-foreground">Activité réelle de votre agent</p>
        </div>
        <Badge className="shrink-0 bg-primary/10 text-primary hover:bg-primary/10">
          <Sparkles className="mr-1 h-3.5 w-3.5" /> Agent actif
        </Badge>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={PhoneCall} label="Appels traités" value={String(calls.length)} hint="depuis la mise en service" />
        <StatCard icon={PhoneForwarded} label="Appels terminés" value={String(finished.length)} hint="conversations complètes" />
        <StatCard icon={Clock} label="Minutes cumulées" value={`${minutes} min`} hint="temps de conversation" />
      </div>

      <section className="mt-6 rounded-2xl border bg-card p-5 shadow-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="truncate font-display text-lg font-semibold">Derniers appels</h2>
          <Button asChild variant="ghost" size="sm" className="shrink-0">
            <Link to="/dashboard/appels">
              Tout voir <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>
        ) : recent.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium">Votre agent n'a pas encore reçu d'appel</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Lancez un appel test sur votre téléphone pour l'entendre, ou explorez la démonstration publique.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button asChild size="sm">
                <Link to="/dashboard/telephone">Tester sur mon téléphone</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/demo">Voir la démonstration</Link>
              </Button>
            </div>
          </div>
        ) : (
          <ul className="mt-3 divide-y">
            {recent.map((call) => (
              <li key={call.callSid} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{call.from}</p>
                  <p className="truncate text-xs text-muted-foreground">{call.summary ?? "Conversation enregistrée"}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-medium">{call.status === "termine" ? "Terminé" : "En cours"}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(call.startedAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof PhoneForwarded;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <p className="mt-3 font-display text-2xl font-bold">{value}</p>
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
