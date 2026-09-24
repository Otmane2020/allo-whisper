import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Boxes, Gauge, PhoneCall, PhoneForwarded, Settings2, TicketCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getUsageStatus } from "@/lib/billing.functions";
import { listLiveCalls } from "@/lib/calls.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({
    meta: [
      { title: "Accueil — AlloClient" },
      {
        name: "description",
        content: "Suivez simplement les appels et l'activité de votre conseillère AlloClient.",
      },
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
  const fetchUsage = useServerFn(getUsageStatus);

  const { data, isLoading } = useQuery({
    queryKey: ["live-calls"],
    queryFn: () => listLiveCalls(),
    refetchInterval: 15000,
  });
  const usageQuery = useQuery({
    queryKey: ["billing-usage"],
    queryFn: () => fetchUsage(),
    refetchInterval: 15000,
  });

  const usage = usageQuery.data;
  const calls = data?.calls ?? [];
  const finished = calls.filter((call) => call.status === "termine");
  const minutes =
    usage?.usedMinutes ??
    Math.round(calls.reduce((total, call) => total + (call.durationSeconds ?? 0), 0) / 60);
  const recent = calls.slice(0, 4);
  const active = calls.find((call) => call.status === "en_cours");
  const weeklyVolume = buildWeeklyVolume(calls);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Vue d'ensemble
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Votre agent téléphonique en un coup d'œil.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={usage?.blocked ? "destructive" : "success"} className="gap-2">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                usage?.blocked ? "bg-destructive-foreground" : "live-dot bg-[#5E9A00]",
              )}
            />
            {usage?.blocked ? "Plafond atteint" : "Agent en ligne"}
          </Badge>
          <Button asChild>
            <Link to="/dashboard/telephone">
              <PhoneCall className="mr-2 h-4 w-4" /> Tester l'agent
            </Link>
          </Button>
        </div>
      </header>

      <section className="mt-6 overflow-hidden rounded-[22px] bg-ink text-ink-foreground shadow-sm">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <Badge className="border-0 bg-signal/15 text-signal">
              <span className="live-dot mr-2 h-2 w-2 rounded-full bg-signal" />
              Votre agent est prêt à répondre
            </Badge>
            <h2 className="mt-4 font-display text-2xl font-bold">
              Votre accueil téléphonique est actif
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-foreground/70">
              Votre agent accueille vos clients, répond avec les informations de votre boutique et vous
              transfère les demandes importantes.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            <Button asChild className="bg-signal text-signal-foreground hover:bg-signal/90">
              <Link to="/dashboard/agent">
                <Settings2 className="mr-2 h-4 w-4" /> Personnaliser l'agent
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
            >
              <Link to="/dashboard/telephone">
                <PhoneCall className="mr-2 h-4 w-4" /> Faire un appel test
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-[22px] border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-display text-lg font-semibold">
                <Gauge className="h-5 w-5 text-primary" />
                Plafond de minutes
              </p>
              {usage ? (
                <span className="text-sm font-semibold">
                  {usage.usedMinutes} / {usage.availableMinutes} min
                </span>
              ) : null}
            </div>
            {usage ? (
              <>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-secondary">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      usage.status === "quota_exceeded"
                        ? "bg-destructive"
                        : usage.status === "warning"
                          ? "bg-amber-500"
                          : "bg-primary",
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, usage.usagePercent))}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {usage.remainingMinutes} min restantes
                  {usage.rechargeMinutes > 0 ? ` · +${usage.rechargeMinutes} min rechargées` : ""}
                  {usage.blocked
                    ? " · Les nouveaux appels IA sont bloqués jusqu'à une recharge ou un changement de forfait."
                    : ""}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {usageQuery.isLoading ? "Calcul de la consommation…" : "Consommation indisponible."}
              </p>
            )}
          </div>
          <Button asChild variant={usage?.blocked ? "default" : "outline"}>
            <Link to="/dashboard/abonnement">
              {usage?.blocked ? "Recharger des minutes" : "Gérer mon plafond"}
            </Link>
          </Button>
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
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Appels reçus" value={String(calls.length)} suffix="ce mois-ci" />
          <Stat
            label="Résolus sans humain"
            value={String(finished.length)}
            suffix="appels"
            highlighted
          />
          <Stat label="Minutes utilisées" value={String(minutes)} suffix="ce mois-ci" />
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="flex flex-col gap-4 rounded-[22px] border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">Appel en cours</h2>
            {active ? (
              <Badge variant="success" className="gap-2">
                <span className="live-dot h-2 w-2 rounded-full bg-[#5E9A00]" />
                En ligne
              </Badge>
            ) : (
              <Badge variant="neutral">Aucun appel</Badge>
            )}
          </div>
          {active ? (
            <div className="flex flex-1 flex-col gap-4 sm:flex-row">
              <div className="flex w-full flex-col justify-between gap-4 rounded-2xl bg-ink p-4 text-ink-foreground sm:w-56">
                <div>
                  <p className="font-mono text-[11px] text-ink-foreground/60">Numéro</p>
                  <p className="text-sm font-semibold">{active.from}</p>
                </div>
                <Waveform />
              </div>
              <div className="flex flex-1 flex-col justify-center gap-2">
                {active.transcript.slice(-3).map((message, index) => (
                  <div
                    key={index}
                    className={cn(
                      "max-w-[90%] rounded-2xl px-4 py-2.5 text-sm leading-snug",
                      message.role === "assistant"
                        ? "self-start rounded-bl-sm bg-secondary"
                        : "self-end rounded-br-sm bg-ink text-ink-foreground",
                    )}
                  >
                    {message.content}
                  </div>
                ))}
                {active.transcript.length === 0 && (
                  <p className="text-sm text-muted-foreground">La conversation démarre…</p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center py-8 text-center">
              <p className="text-sm text-muted-foreground">Aucun appel en cours pour le moment.</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 rounded-[22px] border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">Volume d'appels</h2>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
              7 derniers jours
            </span>
          </div>
          <div className="flex flex-1 items-end justify-between gap-2.5">
            {weeklyVolume.map((day) => (
              <div
                key={day.label}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
              >
                <div
                  className={cn("w-full rounded-[10px]", day.isMax ? "bg-ink" : "bg-muted")}
                  style={{ height: `${day.height}%` }}
                />
                <span className="font-mono text-[11px] text-muted-foreground">{day.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-[22px] border bg-card p-5 shadow-sm sm:p-6">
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
                    <Badge
                      variant={call.status === "termine" ? "success" : "neutral"}
                      className="normal-case"
                    >
                      {call.status === "termine" ? "Terminé" : "En cours"}
                    </Badge>
                    <span className="mt-1 block font-mono text-xs text-muted-foreground">
                      {formatDate(call.startedAt)}
                    </span>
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
    <Link
      to={to}
      className="group rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-display font-semibold">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      <span className="mt-3 inline-flex items-center text-xs font-semibold text-primary">
        Ouvrir{" "}
        <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

const WAVEFORM_HEIGHTS = [12, 30, 23, 19, 26, 31, 22, 30, 53, 65, 72, 53, 35, 24];

function Waveform() {
  return (
    <div className="flex h-16 items-center justify-between gap-[3px]" aria-hidden="true">
      {WAVEFORM_HEIGHTS.map((height, index) => (
        <div
          key={index}
          className="waveform-bar w-1.5 rounded-full bg-signal"
          style={{ height: `${height}px`, animationDelay: `-${(index * 0.14).toFixed(2)}s` }}
        />
      ))}
    </div>
  );
}

const WEEKDAY_LABELS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

function buildWeeklyVolume(calls: { startedAt: string }[]) {
  const counts = new Array(7).fill(0) as number[];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const call of calls) {
    const date = new Date(call.startedAt);
    if (Number.isNaN(date.getTime())) continue;
    const daysAgo = Math.floor((today.getTime() - date.setHours(0, 0, 0, 0)) / 86_400_000);
    if (daysAgo >= 0 && daysAgo < 7) {
      counts[6 - daysAgo] = (counts[6 - daysAgo] ?? 0) + 1;
    }
  }

  const max = Math.max(...counts, 1);
  const start = new Date(today);
  start.setDate(start.getDate() - 6);

  return counts.map((count, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return {
      label: WEEKDAY_LABELS[date.getDay()],
      height: count === 0 ? 6 : Math.max(12, Math.round((count / max) * 100)),
      isMax: count === max && max > 0,
    };
  });
}

function Stat({
  label,
  value,
  suffix,
  highlighted,
}: {
  label: string;
  value: string;
  suffix: string;
  highlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4 rounded-[22px] border p-5",
        highlighted
          ? "border-transparent bg-accent text-accent-foreground"
          : "border-border bg-card",
      )}
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-current opacity-70">
        {label}
      </p>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          {value}
        </span>
        <span className="text-sm opacity-70">{suffix}</span>
      </p>
    </div>
  );
}
