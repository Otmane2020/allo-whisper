import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, CalendarClock, PackageSearch, PhoneForwarded, Sparkles, Ticket } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  activity,
  calls,
  dashboardStats,
  formatCallDate,
  formatDuration,
  getOrder,
  reasonLabels,
  tickets,
} from "@/lib/demo-data";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({
    meta: [
      { title: "Vue d'ensemble — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Appels résolus sans humain, commandes retrouvées, dossiers SAV ouverts et rendez-vous de livraison modifiés.",
      },
      { property: "og:title", content: "Vue d'ensemble — Espace client AlloClient" },
      { property: "og:description", content: "Le tableau de bord SAV de votre agent téléphonique." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardHome,
});

function DashboardHome() {
  const recent = calls.slice(0, 5);
  const usage = Math.round((dashboardStats.minutesConsommees / dashboardStats.minutesIncluses) * 100);
  const openTickets = tickets.filter((t) => t.state !== "resolu");

  const reasonCounts = (Object.keys(reasonLabels) as (keyof typeof reasonLabels)[]).map((reason) => ({
    reason,
    count: calls.filter((c) => c.reason === reason).length,
  }));
  const maxReason = Math.max(...reasonCounts.map((r) => r.count), 1);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Vue d'ensemble</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sept derniers jours · Meubles Atelier</p>
        </div>
        <Badge className="shrink-0 bg-primary/10 text-primary hover:bg-primary/10">
          <Sparkles className="mr-1 h-3.5 w-3.5" /> Agent actif
        </Badge>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Sparkles}
          label="Appels résolus sans humain"
          value={`${dashboardStats.resolusSansHumain} %`}
          hint={`sur ${dashboardStats.appelsTraites} appels traités`}
        />
        <StatCard
          icon={PackageSearch}
          label="Commandes retrouvées"
          value={String(dashboardStats.commandesRetrouvees)}
          hint="pendant l'appel, sans attente"
        />
        <StatCard
          icon={Ticket}
          label="Dossiers SAV ouverts"
          value={String(dashboardStats.ticketsOuverts)}
          hint={`${openTickets.length} en cours de traitement`}
        />
        <StatCard
          icon={CalendarClock}
          label="Rendez-vous modifiés"
          value={String(dashboardStats.rdvModifies)}
          hint="créneaux replanifiés par l'agent"
        />
      </div>

      <section className="mt-6 rounded-2xl border bg-card p-5 shadow-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="truncate font-display text-lg font-semibold">Appels reçus et appels résolus</h2>
          <div className="flex shrink-0 gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-1)]" /> Reçus
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-2)]" /> Résolus par l'IA
            </span>
          </div>
        </div>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={activity} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="gAppels" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gResolus" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", fontSize: 12 }} />
              <Area type="monotone" dataKey="appels" stroke="var(--chart-1)" fill="url(#gAppels)" strokeWidth={2} />
              <Area type="monotone" dataKey="resolus" stroke="var(--chart-2)" fill="url(#gResolus)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="truncate font-display text-lg font-semibold">Derniers appels</h2>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link to="/dashboard/appels">
                Tout voir <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <ul className="mt-3 divide-y">
            {recent.map((call) => {
              const order = getOrder(call.orderId);
              return (
                <li key={call.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {call.callerName ?? call.caller}
                      {order ? <span className="text-muted-foreground"> · {order.reference}</span> : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{call.action}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-medium">{reasonLabels[call.reason]}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatCallDate(call.date)} · {formatDuration(call.durationSec)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-semibold">Consommation</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {dashboardStats.minutesConsommees} min sur {dashboardStats.minutesIncluses} incluses
            </p>
            <Progress value={usage} className="mt-3" />
            <p className="mt-2 text-xs text-muted-foreground">
              {100 - usage} % de marge · taux de transfert humain {dashboardStats.tauxTransfert} %
            </p>
          </section>

          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-semibold">Motifs d'appel</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {reasonCounts.map(({ reason, count }) => (
                <li key={reason}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <span className="truncate text-muted-foreground">{reasonLabels[reason]}</span>
                    <span className="shrink-0 font-medium">{count}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.round((count / maxReason) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h2 className="truncate font-display text-base font-semibold">Dossiers en cours</h2>
              <Button asChild variant="ghost" size="sm" className="shrink-0">
                <Link to="/dashboard/tickets">Voir</Link>
              </Button>
            </div>
            <ul className="mt-2 space-y-2 text-sm">
              {openTickets.map((ticket) => (
                <li key={ticket.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <span className="truncate text-muted-foreground">{ticket.title}</span>
                  <span className="shrink-0 font-medium">{ticket.id}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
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
