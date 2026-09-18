import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  PhoneCall,
  PhoneForwarded,
  Settings2,
  TicketCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listLiveCalls } from "@/lib/calls.functions";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({
    meta: [
      { title: "Accueil — AlloClient" },
      { name: "description", content: "Suivez simplement les appels et l'activité de votre conseillère AlloClient." },
    ],
  }),
  component: DashboardHome,
});

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DashboardHome() {
  const { data, isLoading } = useQuery({
    queryKey: ["live-calls"],
    queryFn: () => listLiveCalls(),
    refetchInterval: 15000,
  });

  const calls = data?.calls ?? [];
  const finished = calls.filter((call) => call.status === "termine");
  const minutes = Math.round(
    calls.reduce((total, call) => total + (call.durationSeconds ?? 0), 0) / 60,
  );
  const recent = calls.slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <p className="text-sm font-medium text-primary">Votre espace AlloClient</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Bonjour 👋</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Retrouvez ici l'essentiel de votre accueil téléphonique, sans réglages compliqués.
        </p>
      </header>

      <section className="mt-6 overflow-hidden rounded-3xl bg-ink text-ink-foreground shadow-sm">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <Badge className="border-0 bg-emerald-400/15 text-emerald-200 hover:bg-emerald-400/15">
              <span className="mr-2 h-2 w-2 rounded-full bg-emerald-300" />
              Léa est prête à répondre
            </Badge>
            <h2 className="mt-4 font-display text-2xl font-bold">Votre accueil téléphonique est actif</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-foreground/70">
              Léa accueille vos clients, répond avec les informations de votre boutique et vous transfère les demandes importantes.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            <Button asChild className="bg-signal text-signal-foreground hover:bg-signal/90">
              <Link to="/dashboard/agent">
                <Settings2 className="mr-2 h-4 w-4" /> Personnaliser Léa
              </Link>
            </Button>
            <Button asChild variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white">
              <Link to="/dashboard/telephone">
                <PhoneCall className="mr-2 h-4 w-4" /> Faire un appel test
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <QuickLink
          to="/dashboard/appels"
          icon={PhoneCall}
          title="Voir les appels"
          description="Écoutez et relisez les conversations."
        />
        <QuickLink
          to="/dashboard/commandes"
          icon={Boxes}
          title="Suivre les commandes"
          description="Retrouvez les demandes liées aux livraisons."
        />
        <QuickLink
          to="/dashboard/tickets"
          icon={TicketCheck}
          title="Traiter les demandes"
          description="Suivez les dossiers qui ont besoin de vous."
        />
      </section>

      <section className="mt-6">
        <h2 className="font-display text-lg font-semibold">Cette période</h2>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Stat icon={PhoneCall} label="Appels" value={String(calls.length)} />
          <Stat icon={CheckCircle2} label="Terminés" value={String(finished.length)} />
          <Stat icon={Clock3} label="Minutes" value={String(minutes)} />
        </div>
      </section>

      <section className="mt-6 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Derniers appels</h2>
            <p className="text-sm text-muted-foreground">Les conversations les plus récentes</p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/dashboard/appels">
              Tout voir <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Chargement des appels…</p>
        ) : recent.length === 0 ? (
          <div className="py-10 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-secondary">
              <PhoneForwarded className="h-5 w-5 text-muted-foreground" />
            </span>
            <p className="mt-3 text-sm font-semibold">Aucun appel pour le moment</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Faites un premier appel test : la conversation apparaîtra automatiquement ici.
            </p>
            <Button asChild size="sm" className="mt-4">
              <Link to="/dashboard/telephone">Faire un appel test</Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-4 divide-y">
            {recent.map((call) => (
              <li key={call.callSid}>
                <Link
                  to="/dashboard/appels"
                  search={{ appel: call.callSid }}
                  className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-secondary/60"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <PhoneCall className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{call.from}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {call.summary ?? "Conversation enregistrée"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs font-medium">{call.status === "termine" ? "Terminé" : "En cours"}</span>
                    <span className="block text-xs text-muted-foreground">{formatDate(call.startedAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function QuickLink({
  to,
  icon: Icon,
  title,
  description,
}: {
  to: "/dashboard/appels" | "/dashboard/commandes" | "/dashboard/tickets";
  icon: typeof PhoneCall;
  title: string;
  description: string;
}) {
  return (
    <Link to={to} className="group rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-display font-semibold">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      <span className="mt-3 inline-flex items-center text-xs font-semibold text-primary">
        Ouvrir <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof PhoneCall; label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <Icon className="h-4 w-4 text-primary" />
      <p className="mt-3 font-display text-2xl font-bold">{value}</p>
      <p className="truncate text-xs text-muted-foreground sm:text-sm">{label}</p>
    </div>
  );
}
