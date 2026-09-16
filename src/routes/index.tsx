import { Link, createFileRoute } from "@tanstack/react-router";
import {
  BrainCircuit,
  CalendarCheck,
  ChartNoAxesColumn,
  Check,
  Phone,
  PhoneCall,
  Plug,
  ShieldCheck,
  Star,
} from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { VoiceDemo } from "@/components/landing/voice-demo";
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
import { faq, features, steps, testimonials } from "@/lib/demo-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlloClient — Vos clients appellent. Votre IA répond." },
      {
        name: "description",
        content:
          "Standard téléphonique IA : réponse 24h/24, prise de rendez-vous, transferts intelligents, transcriptions. Testez une conversation en direct.",
      },
      { property: "og:title", content: "AlloClient — Vos clients appellent. Votre IA répond." },
      {
        property: "og:description",
        content: "Testez la démo vocale, écoutez les voix disponibles et calculez vos gains en une minute.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const icons = {
  phone: Phone,
  calendar: CalendarCheck,
  brain: BrainCircuit,
  shield: ShieldCheck,
  chart: ChartNoAxesColumn,
  plug: Plug,
};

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
              Réception téléphonique par IA · 24h/24
            </Badge>
            <h1 className="mt-5 text-4xl font-bold leading-[1.05] sm:text-6xl">
              Vos clients appellent.
              <br />
              <span className="text-signal">Votre IA répond.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-foreground/75">
              AlloClient décroche en deux sonneries, répond aux questions, prend les rendez-vous et transfère les
              urgences à la bonne personne. Vous recevez le résumé de chaque appel.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="bg-signal text-signal-foreground hover:bg-signal/90">
                <a href="#demo">
                  <PhoneCall className="mr-2 h-5 w-5" />
                  Tester une conversation
                </a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/25 bg-transparent text-ink-foreground hover:bg-white/10 hover:text-ink-foreground"
              >
                <Link to="/dashboard">Voir la démo</Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-foreground/70">
              {["Aucun appel manqué", "Mise en service en une demi-journée", "Données hébergées en Europe"].map(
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
            <p className="font-display text-sm uppercase tracking-wide text-ink-foreground/60">Cette semaine</p>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <Stat value="298" label="appels traités" />
              <Stat value="99 %" label="taux de réponse" />
              <Stat value="106" label="rendez-vous pris" />
              <Stat value="1,4 s" label="temps de réponse" />
            </div>
            <div className="mt-6 rounded-2xl bg-ink/60 p-4 text-sm">
              <p className="text-ink-foreground/60">Dernier appel · il y a 4 minutes</p>
              <p className="mt-1">« Rendez-vous confirmé jeudi 14h30, SMS envoyé. »</p>
            </div>
          </div>
        </div>
      </section>

      <VoiceDemo />

      {/* Fonctionnalités */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <Badge variant="secondary">Ce que fait l'agent</Badge>
            <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Une réceptionniste qui ne dort jamais</h2>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const Icon = icons[feature.icon];
              return (
                <article key={feature.id} className="rounded-2xl border bg-card p-6 shadow-sm">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <AudioSamples />

      {/* Comment ça marche */}
      <section className="bg-secondary/50 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Badge variant="secondary" className="bg-accent text-accent-foreground">
            Mise en place
          </Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Trois étapes, une demi-journée</h2>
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
          <Badge variant="secondary">Ils ont arrêté de courir après le téléphone</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Des équipes enfin disponibles</h2>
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
          <h2 className="text-3xl font-bold sm:text-4xl">Prêt à ne plus rater un seul appel ?</h2>
          <p className="mt-3 text-ink-foreground/70">
            Lancez la démo vocale, puis explorez l'espace client avec des appels, transcriptions et réglages complets.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-signal text-signal-foreground hover:bg-signal/90">
              <a href="#demo">Tester une conversation</a>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/25 bg-transparent text-ink-foreground hover:bg-white/10 hover:text-ink-foreground"
            >
              <Link to="/dashboard">Voir la démo</Link>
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
              Réception téléphonique par intelligence artificielle pour les indépendants, cabinets et PME. Version de
              démonstration : les appels réels, les comptes et le paiement arrivent en phase 2.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground md:justify-end">
            <a href="#demo" className="hover:text-foreground">Démo vocale</a>
            <a href="#voix" className="hover:text-foreground">Voix</a>
            <a href="#roi" className="hover:text-foreground">Calculateur</a>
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
