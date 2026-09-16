import { Link, createFileRoute } from "@tanstack/react-router";
import { PackageSearch, PhoneCall, Search, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  formatCallDate,
  formatEuro,
  getCallsForOrder,
  getTicketsForOrder,
  orderStatusLabels,
  orders,
} from "@/lib/demo-data";

export const Route = createFileRoute("/dashboard/commandes")({
  validateSearch: (search: Record<string, unknown>): { commande?: string } =>
    typeof search["commande"] === "string" ? { commande: search["commande"] } : {},
  head: () => ({
    meta: [
      { title: "Commandes — Espace client AlloClient" },
      {
        name: "description",
        content:
          "La même recherche de commande que l'agent au téléphone : référence, client, transporteur, suivi de livraison et appels liés.",
      },
      { property: "og:title", content: "Commandes — Espace client AlloClient" },
      { property: "og:description", content: "Recherche de commande, suivi transporteur et historique d'appels." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrdersPage,
});

function OrdersPage() {
  const { commande } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(commande ?? orders[0]!.id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) =>
      [o.reference, o.customer, o.phone, o.tracking, o.carrier, o.shop, ...o.items].join(" ").toLowerCase().includes(q),
    );
  }, [query]);

  const selected = orders.find((o) => o.id === selectedId) ?? orders[0]!;
  const linkedCalls = getCallsForOrder(selected.id);
  const linkedTickets = getTicketsForOrder(selected.id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Commandes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          La recherche que l'agent effectue pendant l'appel : référence, numéro de téléphone ou nom du client.
        </p>
      </header>

      <div className="relative mt-5 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="#4812, 06 12 34 56 78, Camille Renard…"
          className="pl-9"
          aria-label="Rechercher une commande"
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="space-y-3">
          {filtered.length === 0 ? (
            <p className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground">
              Aucune commande ne correspond à « {query} ».
            </p>
          ) : (
            filtered.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedId(order.id)}
                className={cn(
                  "w-full rounded-2xl border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/50",
                  selectedId === order.id && "border-primary ring-2 ring-primary/15",
                )}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <p className="truncate font-medium">{order.reference}</p>
                  <Badge variant="secondary" className="shrink-0 font-normal">
                    {order.shop}
                  </Badge>
                </div>
                <p className="truncate text-sm text-muted-foreground">{order.customer}</p>
                <p className="mt-2 truncate text-xs font-medium text-primary">{orderStatusLabels[order.status]}</p>
              </button>
            ))
          )}
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-semibold">{selected.reference}</h2>
              <p className="truncate text-sm text-muted-foreground">
                {selected.customer} · {selected.phone}
              </p>
            </div>
            <Badge className="shrink-0 bg-primary/10 text-primary hover:bg-primary/10">
              {orderStatusLabels[selected.status]}
            </Badge>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Info label="Boutique" value={`${selected.shop} · commande du ${selected.placedAt}`} />
            <Info label="Montant" value={formatEuro(selected.total)} />
            <Info label="Transporteur" value={`${selected.carrier} · ${selected.tracking}`} />
            <Info
              label="Livraison"
              value={
                selected.newDate
                  ? `${selected.newDate} (replanifiée, initialement ${selected.promisedDate})`
                  : selected.promisedDate
              }
            />
          </div>

          {selected.appointmentSlot ? (
            <p className="mt-4 rounded-xl bg-accent px-4 py-3 text-sm text-accent-foreground">
              Créneau de livraison : {selected.appointmentSlot}
            </p>
          ) : null}

          <div className="mt-5">
            <p className="font-display text-sm font-semibold">Articles</p>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {selected.items.map((item) => (
                <li key={item.label}>
                  · {item.quantity} × {item.label} — {formatEuro(item.price)}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6">
            <p className="font-display text-sm font-semibold">Suivi transporteur</p>
            <ol className="mt-3 space-y-3">
              {selected.events.map((event, i) => (
                <li key={`${event.at}-${i}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                  <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                    <Truck className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{event.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {event.at} · {event.location}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border bg-secondary/40 p-4">
              <p className="font-display text-sm font-semibold">Appels liés</p>
              {linkedCalls.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">Aucun appel enregistré pour cette commande.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {linkedCalls.map((call) => (
                    <li key={call.id}>
                      <Link
                        to="/dashboard/appels"
                        search={{ appel: call.id }}
                        className="flex items-start gap-2 hover:text-primary"
                      >
                        <PhoneCall className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0">
                          <span className="block font-medium">{formatCallDate(call.date)}</span>
                          <span className="block text-muted-foreground">{call.action}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border bg-secondary/40 p-4">
              <p className="font-display text-sm font-semibold">Dossiers SAV</p>
              {linkedTickets.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">Aucun dossier ouvert.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {linkedTickets.map((ticket) => (
                    <li key={ticket.id}>
                      <Link to="/dashboard/tickets" className="hover:text-primary">
                        <span className="block font-medium">
                          {ticket.id} · {ticket.title}
                        </span>
                        <span className="block text-muted-foreground">{ticket.owner}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 border-t pt-5">
            <Button
              size="sm"
              onClick={() => toast.success(`SMS de suivi envoyé à ${selected.customer} (démonstration).`)}
            >
              Envoyer le suivi par SMS
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => toast.success(`Dossier SAV créé pour ${selected.reference} (démonstration).`)}
            >
              <PackageSearch className="mr-2 h-4 w-4" /> Ouvrir un dossier SAV
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-secondary/40 p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
