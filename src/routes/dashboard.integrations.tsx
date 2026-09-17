import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, MessageSquare, Webhook } from "lucide-react";

import { StoreConnections } from "@/components/dashboard/store-connections";

export const Route = createFileRoute("/dashboard/integrations")({
  head: () => ({
    meta: [
      { title: "Intégrations — Espace client AlloClient" },
      {
        name: "description",
        content: "Connectez votre boutique Shopify, WooCommerce ou PrestaShop à votre agent vocal AlloClient.",
      },
      { property: "og:title", content: "Intégrations — Espace client AlloClient" },
      { property: "og:description", content: "Connectez AlloClient à votre boutique en ligne." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IntegrationsPage,
});

const upcoming = [
  {
    icon: CalendarClock,
    title: "Agenda et prise de rendez-vous",
    description: "Connexion à votre calendrier pour que l'agent propose et réserve des créneaux de livraison.",
  },
  {
    icon: MessageSquare,
    title: "Messagerie (SMS, e-mail, WhatsApp)",
    description: "Envoi automatique du résumé de l'appel et des confirmations au client.",
  },
  {
    icon: Webhook,
    title: "Webhooks et clé API",
    description: "Recevez chaque appel terminé dans vos propres outils et interrogez AlloClient par API.",
  },
];

function IntegrationsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Intégrations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connectez votre boutique pour que l'agent retrouve commandes, produits et pages pendant l'appel.
        </p>
      </header>

      <div className="mt-6">
        <StoreConnections />
      </div>

      <section className="mt-10">
        <h2 className="font-display text-lg font-semibold">Prochainement</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {upcoming.map((item) => (
            <div key={item.title} className="rounded-2xl border border-dashed bg-card/60 p-4">
              <item.icon className="h-5 w-5 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">{item.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
