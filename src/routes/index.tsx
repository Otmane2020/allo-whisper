import { Link, createFileRoute } from "@tanstack/react-router";
import {
  CalendarClock,
  Check,
  Headset,
  MessageSquare,
  PhoneCall,
  RotateCcw,
  Search,
  Star,
  Ticket,
  Truck,
} from "lucide-react";

import { SiteHeader } from "@/components/site-header";


import { AudioSamples } from "@/components/landing/audio-samples";
import { RoiCalculator } from "@/components/landing/roi-calculator";
import { Pricing } from "@/components/landing/pricing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { advantages, capabilities, faq, sectors, steps, testimonials } from "@/lib/demo-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlloClient — Le SAV téléphonique IA des boutiques en ligne" },
      {
        name: "description",
        content:
          "L'agent téléphonique connecté à votre boutique : il répond aux appels, consulte produits, pages et commandes autorisées, puis conserve l'historique.",
      },
      { property: "og:title", content: "AlloClient — Le SAV téléphonique IA des boutiques en ligne" },
      {
        property: "og:description",
        content: "Créez votre accueil téléphonique IA depuis votre site, puis connectez Shopify, WooCommerce ou PrestaShop pour enrichir les réponses.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const capabilityIcons = {
  search: Search,
  truck: Truck,
  undo: RotateCcw,
  ticket: Ticket,
  calendar: CalendarClock,
  headset: Headset,
  message: MessageSquare,
};

const partners = [
  "Shopify",
  "WooCommerce",
  "PrestaShop",
  "OVH Télécom",
  "Deepgram",
];

function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Héros */}
      <section className="relative overflow-hidden bg-ink text-ink-foreground">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-signal/20 blur-3xl"
        />
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center">
          <div>
            <Badge className="bg-white/10 text-ink-foreground hover:bg-white/15">
              Votre agent préparé à partir de votre site
            </Badge>
            <h1 className="mt-5 text-4xl font-bold leading-[1.05] sm:text-5xl">
              Le service client téléphonique conçu pour
              <span className="text-signal"> les boutiques en ligne.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-foreground/75">
              Entrez l'adresse de votre boutique : AlloClient prépare votre conseillère, son message d'accueil et ses
              premières réponses. Vous choisissez ensuite votre numéro, votre forfait et les connexions à activer.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="bg-signal text-signal-foreground hover:bg-signal/90">
                <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                  <PhoneCall className="mr-2 h-5 w-5" />
                  Créer mon agent en 5 min
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/25 bg-transparent text-ink-foreground hover:bg-white/10 hover:text-ink-foreground"
              >
                <Link to="/demo">Voir la démo</Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-foreground/70">
              {["Pas de carte bancaire pour démarrer", "Préconfiguration depuis votre site", "Activation quand vous êtes prêt"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-signal" />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="font-display text-sm uppercase tracking-wide text-ink-foreground/60">Exemple de tableau de bord · données fictives</p>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <Stat value="415" label="appels traités" />
              <Stat value="78 %" label="résolus sans humain" />
              <Stat value="372" label="commandes retrouvées" />
              <Stat value="46" label="dossiers SAV ouverts" />
            </div>
            <div className="mt-6 rounded-2xl bg-ink/60 p-4 text-sm">
              <p className="text-ink-foreground/60">Dernier appel · il y a 6 minutes</p>
              <p className="mt-1">
                « Commande #4812 retrouvée, retard transporteur expliqué, livraison replanifiée au 19 septembre, SMS
                envoyé. »
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-3 px-4 py-5 sm:px-6">
            <span className="text-xs uppercase tracking-wide text-ink-foreground/50">Connecté à</span>
            {partners.map((partner) => (
              <span key={partner} className="font-display text-sm text-ink-foreground/75">
                {partner}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="demo" className="scroll-mt-24 border-b bg-secondary/40 py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <Badge variant="secondary">Démonstration interactive</Badge>
            <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Écoutez un appel complet, du décroché au résumé</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Identification de l'appelant, recherche de la commande, vérification du transporteur, action SAV et
              récapitulatif envoyé au client : tout se déroule sur la page de démonstration.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            <Button asChild size="lg" className="bg-signal text-signal-foreground hover:bg-signal/90">
              <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                Créer mon agent
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/demo">
                <PhoneCall className="mr-2 h-5 w-5" />
                Voir la démo
              </Link>
            </Button>
          </div>
        </div>
      </section>


      {/* Capacités */}
      <section id="capacites" className="scroll-mt-24 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <Badge variant="secondary">Fonctions actuellement disponibles</Badge>
            <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Des réponses reliées aux données autorisées</h2>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((capability) => {
              const Icon = capabilityIcons[capability.icon];
              return (
                <article key={capability.id} className="rounded-2xl border bg-card p-6 shadow-sm">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold">{capability.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{capability.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pour qui */}
      <section id="secteurs" className="scroll-mt-24 bg-secondary/50 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Badge variant="secondary" className="bg-accent text-accent-foreground">
            Pour qui
          </Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Les boutiques dont la livraison fait sonner le téléphone</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Produits lourds, créneaux de livraison, installation à domicile : ce sont les appels les plus répétitifs et
            les plus coûteux à traiter.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sectors.map((sector) => (
              <article key={sector.id} className="rounded-2xl border bg-card p-6 shadow-sm">
                <h3 className="font-display text-lg font-semibold">{sector.name}</h3>
                <p className="mt-2 font-display text-sm text-primary">{sector.typicalCall}</p>
                <p className="mt-2 text-sm text-muted-foreground">{sector.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <AudioSamples />

      {/* Différenciation */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Badge variant="secondary">Notre différence</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Pas une voix de plus : un outil de SAV</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {advantages.map((advantage) => (
              <div key={advantage.id} className="rounded-2xl border bg-card p-5 shadow-sm">
                <h3 className="font-display text-base font-semibold">{advantage.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{advantage.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mise en place */}
      <section className="bg-secondary/50 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Badge variant="secondary" className="bg-accent text-accent-foreground">
            Mise en place
          </Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Commencez par votre site, activez quand vous êtes prêt</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.id} className="rounded-2xl border bg-card p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-primary font-display font-bold text-primary-foreground">
                  {step.id}
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <RoiCalculator />

      {/* Témoignages */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Badge variant="secondary">Scénarios illustratifs · données fictives</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Moins d'appels perdus, moins de questions répétitives</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {testimonials.map((item) => (
              <figure key={item.id} className="flex flex-col rounded-2xl border bg-card p-6 shadow-sm">
                <div className="flex gap-1 text-signal">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed">« {item.quote} »</blockquote>
                <p className="mt-4 font-display text-sm font-semibold text-primary">{item.metric}</p>
                <figcaption className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-t pt-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent font-display text-sm font-bold text-accent-foreground">
                    {item.initials}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.role}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <Pricing />

      {/* FAQ */}
      <section id="faq" className="scroll-mt-24 bg-secondary/50 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Badge variant="secondary">Questions fréquentes</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Ce que l'on nous demande le plus</h2>
          <Accordion type="single" collapsible className="mt-6">
            {faq.map((item) => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger className="text-left font-display">{item.question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{item.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Appel à l'action final */}
      <section className="bg-ink py-16 text-ink-foreground sm:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold sm:text-4xl">Votre boutique peut avoir son propre accueil téléphonique IA.</h2>
          <p className="mt-3 text-ink-foreground/70">
            Commencez avec l'adresse de votre site. AlloClient prépare votre agent avant de vous demander d'activer un
            numéro ou un forfait.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-signal text-signal-foreground hover:bg-signal/90">
              <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                Créer mon agent
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/25 bg-transparent text-ink-foreground hover:bg-white/10 hover:text-ink-foreground"
            >
              <Link to="/demo">Voir la démo</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t bg-background py-10">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <PhoneCall className="h-4 w-4" />
              </span>
              <span className="font-display text-lg font-bold">AlloClient</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">
              L'agent téléphonique IA connecté à votre boutique. Les connecteurs Shopify,
              WooCommerce et PrestaShop, la téléphonie et le paiement Stripe sont disponibles ;
              les connexions directes aux transporteurs restent en préparation.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground md:justify-end">
            <Link to="/demo" className="hover:text-foreground">Démo complète</Link>
            <Link to="/auth" className="hover:text-foreground">Connexion</Link>
            <Link to="/mentions-legales" className="hover:text-foreground">Mentions légales</Link>
            <Link to="/confidentialite" className="hover:text-foreground">Confidentialité</Link>
            <Link to="/cgv" className="hover:text-foreground">CGV</Link>

            <a href="#capacites" className="hover:text-foreground">Capacités</a>
            <a href="#secteurs" className="hover:text-foreground">Secteurs</a>
            <a href="#tarifs" className="hover:text-foreground">Tarifs</a>
            <Link to="/dashboard" className="hover:text-foreground">Espace client</Link>
          </nav>
        </div>
        <p className="mx-auto mt-8 max-w-6xl px-4 text-xs text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} AlloClient. Données de démonstration.
        </p>
      </footer>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-4">
      <p className="font-display text-2xl font-bold text-signal">{value}</p>
      <p className="text-xs text-ink-foreground/65">{label}</p>
    </div>
  );
}
