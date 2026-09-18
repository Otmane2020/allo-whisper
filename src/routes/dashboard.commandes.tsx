import { Link, createFileRoute } from "@tanstack/react-router";
import { PackageSearch } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { listStores, type StoreRow } from "@/lib/stores.functions";

import { Button } from "@/components/ui/button";
import { VoiceResources } from "@/components/dashboard/voice-resources";

export const Route = createFileRoute("/dashboard/commandes")({
  validateSearch: (search: Record<string, unknown>): { commande?: string } =>
    typeof search["commande"] === "string" ? { commande: search["commande"] } : {},
  head: () => ({
    meta: [
      { title: "Commandes — Espace client AlloClient" },
      {
        name: "description",
        content:
          "La même recherche de commande que l'agent au téléphone : référence, client, transporteur et suivi de livraison.",
      },
      { property: "og:title", content: "Commandes — Espace client AlloClient" },
      {
        property: "og:description",
        content: "Recherche de commande, suivi transporteur et historique d'appels.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrdersPage,
});

function OrdersPage() {
  const load = useServerFn(listStores);
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      try { const rows = await load({}); if (mounted) { setStores(rows); setError(""); } }
      catch { if (mounted) setError("Impossible de charger vos boutiques."); }
      finally { if (mounted) setLoading(false); }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    return () => { mounted = false; clearInterval(timer); };
  }, [load]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Commandes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Votre agent consulte les commandes importées après vérification de la référence et de l'e-mail de l'appelant.
        </p>
      </header>

      <div className="mt-6 rounded-2xl border bg-card p-10 text-center shadow-sm">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
          <PackageSearch className="h-5 w-5" />
        </span>
        <p className="mt-4 font-display text-lg font-semibold">{loading ? "Chargement de vos boutiques…" : error || (stores.length ? "Vos données boutique" : "Aucune boutique connectée")}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {stores.length ? "Suivez la synchronisation et gérez les accès depuis vos intégrations." : "Connectez votre boutique pour donner à l'agent accès à vos vraies données."}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild size="sm">
            <Link to="/dashboard/integrations">{stores.length ? "Gérer la synchronisation" : "Connecter ma boutique"}</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/demo">Voir la démonstration</Link>
          </Button>
        </div>
        {stores.length ? <ul className="mt-5 space-y-3 text-left" aria-live="polite">{stores.map(store => <li key={store.id} className="rounded-xl border p-4">
          <p className="font-semibold">{store.name}</p>
          <p className="text-sm text-muted-foreground">{store.sync?.counts['orders'] ?? 0} commandes · {store.sync?.counts['products'] ?? 0} fiches produit / variantes · {store.sync?.counts['pages'] ?? 0} pages</p>
          <p className="text-xs text-muted-foreground">{store.sync?.status === 'complete' ? 'Synchronisation complète' : store.sync?.last_error || (store.platform === 'shopify' ? 'Import automatique en préparation ou en cours' : 'Lecture en direct disponible dans les intégrations')}</p>
        </li>)}</ul> : null}
      </div>
      <VoiceResources />
    </div>
  );
}
