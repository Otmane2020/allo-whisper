import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, PhoneCall } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { VoiceDemo } from "@/components/landing/voice-demo";
import { AudioSamples } from "@/components/landing/audio-samples";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "Démo complète — AlloClient, SAV téléphonique IA" },
      {
        name: "description",
        content:
          "Écoutez un appel complet : identification, recherche de commande, réponse transporteur, action SAV et résumé dans le tableau de bord.",
      },
      { property: "og:title", content: "Démo complète — AlloClient" },
      {
        property: "og:description",
        content:
          "Appel simulé de bout en bout : commande retrouvée, retard expliqué, SMS envoyé, résumé enregistré.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DemoPage,
});

function DemoPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <Badge className="bg-signal/15 text-signal hover:bg-signal/15">
            Démo gratuite · sans carte bancaire
          </Badge>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
            Un appel complet, du décroché au résumé dans votre tableau de bord.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-foreground/75">
            Choisissez un scénario, lancez l'appel et suivez chaque étape : identification de
            l'appelant, recherche de la commande, vérification du transporteur, action SAV et
            récapitulatif envoyé au client.
          </p>
          <p className="mt-3 text-sm font-medium text-signal">
            Aucun paiement et aucune inscription ne sont nécessaires pour tester l'agent.
          </p>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-foreground/70">
            {[
              "Scénarios réels de boutique",
              "Voix française naturelle",
              "Résumé visible côté espace client",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-signal" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <VoiceDemo />
      <AudioSamples />

      <section className="bg-ink py-16 text-ink-foreground sm:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold sm:text-4xl">
            Envie de le brancher sur votre boutique ?
          </h2>
          <p className="mt-3 text-ink-foreground/70">
            Créez votre compte, reliez Shopify, WooCommerce ou PrestaShop et laissez l'agent lire
            vos commandes, vos produits et vos pages d'information.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="bg-signal text-signal-foreground hover:bg-signal/90"
            >
              <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                <PhoneCall className="mr-2 h-5 w-5" />
                Créer mon compte
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/25 bg-transparent text-ink-foreground hover:bg-white/10 hover:text-ink-foreground"
            >
              <Link to="/dashboard">Voir l'espace client</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
