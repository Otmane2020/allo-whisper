import { useServerFn } from "@tanstack/react-start";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Loader2, PackageSearch, RefreshCw, Search, Store } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoiceResources } from "@/components/dashboard/voice-resources";
import {
  listStores,
  readStoreResource,
  type StoreItem,
  type StoreRow,
} from "@/lib/stores.functions";

export const Route = createFileRoute("/dashboard/commandes")({
  validateSearch: (search: Record<string, unknown>): { commande?: string } =>
    typeof search["commande"] === "string" ? { commande: search["commande"] } : {},
  head: () => ({
    meta: [
      { title: "Commandes — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Les commandes synchronisées depuis Shopify, WooCommerce ou PrestaShop et consultées par votre agent.",
      },
      { property: "og:title", content: "Commandes — Espace client AlloClient" },
      {
        property: "og:description",
        content: "Recherche de commande synchronisée avec votre boutique.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrdersPage,
});

type SyncedOrder = StoreItem & {
  storeId: string;
  storeName: string;
  platform: StoreRow["platform"];
};

const platformLabels: Record<StoreRow["platform"], string> = {
  shopify: "Shopify",
  woocommerce: "WooCommerce",
  prestashop: "PrestaShop",
};

function OrdersPage() {
  const searchParams = Route.useSearch();
  const loadStores = useServerFn(listStores);
  const readResource = useServerFn(readStoreResource);
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [orders, setOrders] = useState<SyncedOrder[]>([]);
  const [query, setQuery] = useState(searchParams.commande ?? "");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const synchronize = useCallback(
    async (silent = false) => {
      if (silent) setSyncing(true);
      else setLoading(true);
      try {
        const connectedStores = await loadStores({});
        setStores(connectedStores);
        const readableStores = connectedStores.filter((store) => store.access_orders);
        const results = await Promise.all(
          readableStores.map(async (store) => {
            const result = await readResource({ data: { id: store.id, resource: "orders" } });
            if (!result.ok)
              return { orders: [] as SyncedOrder[], error: `${store.name} : ${result.message}` };
            return {
              orders: result.items.map((item) => ({
                ...item,
                storeId: store.id,
                storeName: store.name,
                platform: store.platform,
              })),
              error: "",
            };
          }),
        );
        setOrders(results.flatMap((result) => result.orders));
        setErrors(results.map((result) => result.error).filter(Boolean));
        if (silent) toast.success("Commandes actualisées depuis vos boutiques.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Synchronisation impossible.");
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [loadStores, readResource],
  );

  useEffect(() => {
    void synchronize();
  }, [synchronize]);

  const filteredOrders = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fr");
    if (!normalized) return orders;
    return orders.filter((order) =>
      `${order.title} ${order.subtitle} ${order.detail} ${order.storeName}`
        .toLocaleLowerCase("fr")
        .includes(normalized),
    );
  }, [orders, query]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Commandes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Les vraies commandes consultées par votre agent pendant les appels.
          </p>
        </div>
        {stores.length > 0 ? (
          <Button
            variant="outline"
            size="sm"
            disabled={syncing}
            onClick={() => void synchronize(true)}
          >
            {syncing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Actualiser
          </Button>
        ) : null}
      </header>

      {loading ? (
        <div className="mt-6 flex items-center justify-center rounded-2xl border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Synchronisation avec vos boutiques…
        </div>
      ) : stores.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {stores.map((store) => (
              <div key={store.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Store className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate text-sm font-medium">{store.name}</span>
                  </div>
                  <Badge
                    variant={
                      store.status === "connected"
                        ? "default"
                        : store.status === "error"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {store.status === "connected"
                      ? "Connectée"
                      : store.status === "error"
                        ? "Erreur"
                        : "À tester"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {platformLabels[store.platform]}
                </p>
                {store.platform === "shopify" ? (
                  <div className="mt-2 text-xs text-muted-foreground" aria-live="polite">
                    <p>
                      {store.sync?.counts["orders"] ?? 0} commandes ·{" "}
                      {store.sync?.counts["products"] ?? 0} fiches produit / variantes ·{" "}
                      {store.sync?.counts["pages"] ?? 0} pages importées pour l'agent
                    </p>
                    <p>
                      {store.sync?.status === "complete"
                        ? "Synchronisation complète"
                        : store.sync?.last_error || "Import automatique en préparation ou en cours"}
                    </p>
                    <Link to="/dashboard/integrations" className="text-primary underline">
                      Gérer la synchronisation
                    </Link>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {errors.length ? (
            <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          ) : null}

          <section className="mt-6 rounded-2xl border bg-card p-5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Rechercher parmi les commandes affichées"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="pl-9"
                placeholder="Référence ou statut de commande…"
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-sm font-medium">
                {filteredOrders.length} commande{filteredOrders.length > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-muted-foreground">
                Aperçu en direct : 20 commandes maximum par boutique, distinct de l'import complet
                de l'agent.
              </p>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed p-8 text-center">
                <PackageSearch className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">
                  {orders.length
                    ? "Aucune commande ne correspond à cette recherche"
                    : "Aucune commande renvoyée par la boutique"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Vérifiez les droits d'accès aux commandes dans votre intégration.
                </p>
              </div>
            ) : (
              <div className="mt-3 divide-y rounded-xl border">
                {filteredOrders.map((order) => (
                  <article key={`${order.storeId}-${order.id}`} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{order.title}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{order.subtitle}</p>
                      </div>
                      <Badge variant="outline">{order.storeName}</Badge>
                    </div>
                    {order.detail && order.detail !== "—" ? (
                      <p className="mt-2 text-xs text-muted-foreground">{order.detail}</p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      {!loading && stores.length === 0 ? <VoiceResources /> : null}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mt-6 rounded-2xl border bg-card p-10 text-center shadow-sm">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
        <PackageSearch className="h-5 w-5" />
      </span>
      <p className="mt-4 font-display text-lg font-semibold">Aucune boutique connectée</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        Connectez Shopify, WooCommerce ou PrestaShop. Les commandes apparaîtront automatiquement
        ici, sans import JSON.
      </p>
      <Button asChild size="sm" className="mt-5">
        <Link to="/dashboard/integrations">Connecter ma boutique</Link>
      </Button>
    </div>
  );
}
