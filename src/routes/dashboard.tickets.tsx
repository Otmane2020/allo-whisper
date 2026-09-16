import { Link, createFileRoute } from "@tanstack/react-router";
import { Bot, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type SupportTicket, formatCallDate, getOrder, reasonLabels, tickets } from "@/lib/demo-data";

export const Route = createFileRoute("/dashboard/tickets")({
  head: () => ({
    meta: [
      { title: "Dossiers SAV — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Les dossiers SAV ouverts automatiquement par l'agent pendant l'appel : priorité, responsable, commande liée et suite donnée.",
      },
      { property: "og:title", content: "Dossiers SAV — Espace client AlloClient" },
      { property: "og:description", content: "Suivi des réclamations, avaries, retours et rappels clients." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TicketsPage,
});

const stateLabels: Record<SupportTicket["state"], string> = {
  ouvert: "Ouvert",
  en_cours: "En cours",
  resolu: "Résolu",
};

const stateStyles: Record<SupportTicket["state"], string> = {
  ouvert: "bg-destructive/10 text-destructive",
  en_cours: "bg-accent text-accent-foreground",
  resolu: "bg-primary/10 text-primary",
};

const priorityStyles: Record<SupportTicket["priority"], string> = {
  haute: "border-destructive/40 text-destructive",
  moyenne: "border-primary/40 text-primary",
  basse: "border-border text-muted-foreground",
};

const filters = ["tous", "ouvert", "en_cours", "resolu"] as const;

function TicketsPage() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("tous");

  const visible = useMemo(
    () => (filter === "tous" ? tickets : tickets.filter((t) => t.state === filter)),
    [filter],
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Dossiers SAV</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ouverts automatiquement pendant l'appel, avec la commande concernée et la suite donnée.
        </p>
      </header>

      <div className="mt-5 flex flex-wrap gap-2">
        {filters.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              filter === value
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {value === "tous" ? "Tous" : stateLabels[value]}
            <span className="ml-1.5 text-xs opacity-70">
              {value === "tous" ? tickets.length : tickets.filter((t) => t.state === value).length}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {visible.length === 0 ? (
          <p className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
            Aucun dossier dans cet état.
          </p>
        ) : (
          visible.map((ticket) => {
            const order = getOrder(ticket.orderId);
            return (
              <article key={ticket.id} className="rounded-2xl border bg-card p-5 shadow-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-semibold">{ticket.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {ticket.id} · {reasonLabels[ticket.reason]} · ouvert le {formatCallDate(ticket.openedAt)}
                    </p>
                  </div>
                  <Badge className={cn("shrink-0 hover:bg-inherit", stateStyles[ticket.state])}>
                    {stateLabels[ticket.state]}
                  </Badge>
                </div>

                <p className="mt-3 text-sm text-muted-foreground">{ticket.note}</p>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className={cn("rounded-full border px-2.5 py-1 font-medium", priorityStyles[ticket.priority])}>
                    Priorité {ticket.priority}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1">
                    {ticket.openedBy === "Agent IA" ? <Bot className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
                    Ouvert par {ticket.openedBy}
                  </span>
                  <span className="rounded-full bg-secondary px-2.5 py-1">Suivi par {ticket.owner}</span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                  {order ? (
                    <Button asChild size="sm" variant="outline">
                      <Link to="/dashboard/commandes" search={{ commande: order.id }}>
                        Voir la commande {order.reference}
                      </Link>
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => toast.success(`Relance envoyée à ${ticket.owner} pour ${ticket.id}.`)}
                  >
                    Relancer le responsable
                  </Button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
