import { Link, createFileRoute } from "@tanstack/react-router";
import { PackageSearch } from "lucide-react";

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
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Commandes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          La recherche que l'agent effectue pendant l'appel : référence, numéro de téléphone ou nom
          du client.
        </p>
      </header>

      <div className="mt-6 rounded-2xl border bg-card p-10 text-center shadow-sm">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
          <PackageSearch className="h-5 w-5" />
        </span>
        <p className="mt-4 font-display text-lg font-semibold">Aucune boutique connectée</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Connectez Shopify, WooCommerce ou PrestaShop pour retrouver ici vos vraies commandes,
          celles que l'agent consulte pendant l'appel.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild size="sm">
            <Link to="/dashboard/integrations">Connecter ma boutique</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/demo">Voir la démonstration</Link>
          </Button>
        </div>
      </div>
      <VoiceResources />
    </div>
  );
}
