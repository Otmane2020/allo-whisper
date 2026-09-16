import { Link, createFileRoute } from "@tanstack/react-router";
import { Download, Package, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  type CallReason,
  type CallStatus,
  type Carrier,
  calls,
  carriers,
  formatCallDate,
  formatDuration,
  getOrder,
  reasonLabels,
  statusLabels,
} from "@/lib/demo-data";

export const Route = createFileRoute("/dashboard/appels")({
  validateSearch: (search: Record<string, unknown>): { appel?: string } =>
    typeof search["appel"] === "string" ? { appel: search["appel"] } : {},
  head: () => ({
    meta: [
      { title: "Journal d'appels — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Chaque appel avec sa commande, son transporteur, l'action réalisée et la transcription complète. Filtres par motif et par transporteur.",
      },
      { property: "og:title", content: "Journal d'appels — Espace client AlloClient" },
      { property: "og:description", content: "Appels, commandes liées, actions déclenchées et transcriptions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CallsPage,
});

const statusStyles: Record<CallStatus, string> = {
  resolu: "bg-primary/10 text-primary",
  transfere: "bg-destructive/10 text-destructive",
  ticket: "bg-accent text-accent-foreground",
  rappel: "bg-secondary text-secondary-foreground",
};

function CallsPage() {
  const { appel } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState<CallReason | "tous">("tous");
  const [carrier, setCarrier] = useState<Carrier | "tous">("tous");
  const [selectedId, setSelectedId] = useState<string | null>(appel ?? calls[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return calls.filter((call) => {
      if (reason !== "tous" && call.reason !== reason) return false;
      if (carrier !== "tous" && call.carrier !== carrier) return false;
      if (!q) return true;
      const order = getOrder(call.orderId);
      return [
        call.caller,
        call.callerName ?? "",
        call.summary,
        call.outcome,
        call.action,
        order?.reference ?? "",
        ...call.tags,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [query, reason, carrier]);

  const selected = calls.find((c) => c.id === selectedId) ?? null;
  const selectedOrder = getOrder(selected?.orderId ?? null);
  const hasFilters = query !== "" || reason !== "tous" || carrier !== "tous";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Journal d'appels</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtered.length} appel{filtered.length > 1 ? "s" : ""} affiché{filtered.length > 1 ? "s" : ""} sur{" "}
            {calls.length}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={() => toast.success(`${filtered.length} appels exportés au format CSV (démonstration).`)}
        >
          <Download className="mr-2 h-4 w-4" /> Exporter
        </Button>
      </header>

      <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px_190px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom, numéro, commande, action…"
            className="pl-9"
            aria-label="Rechercher un appel"
          />
        </div>
        <Select value={reason} onValueChange={(v) => setReason(v as CallReason | "tous")}>
          <SelectTrigger aria-label="Filtrer par motif">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les motifs</SelectItem>
            {(Object.keys(reasonLabels) as CallReason[]).map((r) => (
              <SelectItem key={r} value={r}>
                {reasonLabels[r]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={carrier} onValueChange={(v) => setCarrier(v as Carrier | "tous")}>
          <SelectTrigger aria-label="Filtrer par transporteur">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les transporteurs</SelectItem>
            {carriers.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {hasFilters ? (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            setReason("tous");
            setCarrier("tous");
          }}
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <X className="h-3.5 w-3.5" /> Réinitialiser les filtres
        </button>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="space-y-3">
          {filtered.length === 0 ? (
            <p className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
              Aucun appel ne correspond à ces filtres. Essayez un autre mot-clé.
            </p>
          ) : (
            filtered.map((call) => {
              const order = getOrder(call.orderId);
              return (
                <button
                  key={call.id}
                  type="button"
                  onClick={() => setSelectedId(call.id)}
                  className={cn(
                    "w-full rounded-2xl border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/50",
                    selectedId === call.id && "border-primary ring-2 ring-primary/15",
                  )}
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{call.callerName ?? "Appelant inconnu"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {call.caller}
                        {order ? ` · ${order.shop} ${order.reference}` : " · aucune commande associée"}
                      </p>
                    </div>
                    <Badge className={cn("shrink-0 hover:bg-inherit", statusStyles[call.status])}>
                      {statusLabels[call.status]}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{call.summary}</p>
                  <p className="mt-2 text-xs font-medium text-primary">{call.action}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatCallDate(call.date)}</span>
                    <span>·</span>
                    <span>{formatDuration(call.durationSec)}</span>
                    <span>·</span>
                    <span>{reasonLabels[call.reason]}</span>
                    {call.carrier ? (
                      <Badge variant="secondary" className="font-normal">
                        {call.carrier}
                      </Badge>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </section>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            {selected ? (
              <>
                <h2 className="font-display text-lg font-semibold">Détail de l'appel</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {selected.callerName ?? selected.caller} · {formatCallDate(selected.date)} ·{" "}
                  {formatDuration(selected.durationSec)}
                </p>

                {selectedOrder ? (
                  <Link
                    to="/dashboard/commandes"
                    search={{ commande: selectedOrder.id }}
                    className="mt-3 flex items-start gap-2 rounded-xl border bg-secondary/50 p-3 transition-colors hover:border-primary/50"
                  >
                    <Package className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 text-xs">
                      <span className="block font-medium">
                        {selectedOrder.shop} {selectedOrder.reference} · {selectedOrder.customer}
                      </span>
                      <span className="block text-muted-foreground">
                        {selectedOrder.carrier} · {selectedOrder.tracking}
                      </span>
                    </span>
                  </Link>
                ) : null}

                <div className="mt-4 max-h-[22rem] space-y-3 overflow-y-auto pr-1">
                  {selected.transcript.map((line, i) => (
                    <div
                      key={`${selected.id}-${i}`}
                      className={cn("flex", line.speaker === "agent" ? "justify-start" : "justify-end")}
                    >
                      <div
                        className={cn(
                          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm",
                          line.speaker === "agent"
                            ? "rounded-tl-sm bg-secondary text-secondary-foreground"
                            : "rounded-tr-sm bg-primary text-primary-foreground",
                        )}
                      >
                        <p className="text-[10px] uppercase tracking-wide opacity-70">
                          {line.speaker === "agent" ? "Agent" : "Client"} · {line.at}
                        </p>
                        <p className="mt-0.5">{line.text}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex gap-2 border-t pt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => toast.success("Transcription copiée (démonstration).")}
                  >
                    Copier
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => toast.success(`Rappel programmé pour ${selected.callerName ?? selected.caller}.`)}
                  >
                    Rappeler le client
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Sélectionnez un appel pour lire son détail.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
