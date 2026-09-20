import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Clock3,
  Headphones,
  MessageSquareText,
  PhoneCall,
  PhoneOutgoing,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Workflow,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { SiteHeader } from "@/components/site-header";
import { AudioSamples } from "@/components/landing/audio-samples";
import { RoiCalculator } from "@/components/landing/roi-calculator";
import { Pricing } from "@/components/landing/pricing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { capabilities, faq, sectors, testimonials } from "@/lib/demo-data";
import { requestPublicTestCall } from "@/lib/gateway.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlloClient — L'accueil téléphonique IA pour l'e-commerce" },
      {
        name: "description",
        content:
          "Créez un agent téléphonique IA à partir de votre boutique. AlloClient répond aux appels, consulte vos données autorisées et conserve l'historique dans votre espace.",
      },
      {
        property: "og:title",
        content: "AlloClient — L'accueil téléphonique IA pour l'e-commerce",
      },
      {
        property: "og:description",
        content:
          "Testez l'agent par téléphone avant de vous inscrire, puis créez votre propre assistant à partir de votre site.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const partners = ["Shopify", "WooCommerce", "PrestaShop", "Téléphonie professionnelle", "Deepgram"];

const quickBenefits = [
  {
    icon: Store,
    title: "Entrez votre site",
    description: "L'IA analyse les pages publiques de votre entreprise et prépare un premier assistant personnalisé.",
  },
  {
    icon: Workflow,
    title: "Personnalisez l'assistant",
    description: "Choisissez son accueil, son ton, sa voix, ses connaissances et les règles de transfert.",
  },
  {
    icon: PhoneCall,
    title: "Testez puis activez",
    description: "Écoutez le résultat au téléphone, puis choisissez votre numéro et votre forfait quand vous êtes prêt.",
  },
];

function LandingPage() {
  const runPublicDemoCall = useServerFn(requestPublicTestCall);
  const [phone, setPhone] = useState("");
  const [calling, setCalling] = useState(false);
  const [callResult, setCallResult] = useState<{ ok: boolean; message: string } | null>(null);

  const startPhoneDemo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (calling) return;
    setCalling(true);
    setCallResult(null);
    try {
      const result = await runPublicDemoCall({
        data: { phone, consent: true, website: "" },
      });
      setCallResult(result);
      if (result.ok && typeof window !== "undefined") {
        window.sessionStorage.setItem("alloclient:demo-phone", phone.trim());
      }
    } catch {
      setCallResult({
        ok: false,
        message: "Impossible de lancer l'appel test pour le moment. Réessayez dans quelques instants.",
      });
    } finally {
      setCalling(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main>
        <section className="relative overflow-hidden border-b bg-background">
          <div
            aria-hidden
            className="pointer-events-none absolute -left-24 top-32 h-72 w-72 rounded-full bg-signal/20 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 top-8 h-80 w-80 rounded-full bg-primary/15 blur-3xl"
          />
          <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-16 text-center sm:px-6 sm:pb-16 sm:pt-24">
            <Badge variant="secondary" className="rounded-full px-4 py-1.5">
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Testez réellement la voix avant de vous inscrire
            </Badge>

            <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Ne manquez plus un appel client.
              <span className="block text-primary">L'IA décroche pour vous.</span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Entrez votre numéro et recevez un vrai appel de démonstration. Parlez à l'agent comme un client :
              aucune inscription n'est nécessaire pour l'essayer.
            </p>

            <form
              id="test-ia"
              onSubmit={startPhoneDemo}
              className="mx-auto mt-8 max-w-2xl rounded-2xl border bg-card p-2 shadow-xl shadow-primary/5"
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3">
                  <span className="shrink-0 text-lg" aria-hidden>🇫🇷</span>
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="06 12 34 56 78"
                    aria-label="Votre numéro de téléphone"
                    className="h-12 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="h-12 px-6"
                  disabled={calling || phone.trim().length < 6}
                >
                  <PhoneOutgoing className="mr-2 h-4 w-4" />
                  {calling ? "Appel en cours…" : "Je teste l'IA"}
                </Button>
              </div>
              <p className="px-3 pb-1 pt-2 text-left text-[11px] leading-relaxed text-muted-foreground">
                En demandant l'appel, vous acceptez d'être contacté sur ce numéro pour cette démonstration.
              </p>
            </form>

            {callResult ? (
              <div
                className={`mx-auto mt-4 max-w-2xl rounded-xl border px-4 py-3 text-sm ${
                  callResult.ok ? "border-primary/25 bg-primary/5 text-foreground" : "bg-secondary/60 text-muted-foreground"
                }`}
              >
                <p>{callResult.message}</p>
                {callResult.ok ? (
                  <Button asChild size="sm" className="mt-3">
                    <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                      Créer mon propre assistant
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <Link to="/demo">Tester la démo vocale maintenant</Link>
                  </Button>
                )}
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-primary" />
                Test avant inscription
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5 text-primary" />
                Appel en quelques secondes
              </span>
              <Link
                to="/auth"
                search={{ mode: "signup", next: "/onboarding" }}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                Créer directement mon assistant
              </Link>
            </div>

            <div className="mx-auto mt-10 max-w-5xl rounded-[2rem] border bg-card p-3 shadow-2xl shadow-primary/10 sm:p-5">
              <div className="overflow-hidden rounded-2xl border bg-secondary/35 text-left">
                <div className="flex items-center gap-2 border-b bg-card px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
                  <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/25" />
                  <span className="ml-3 text-xs font-medium text-muted-foreground">Aperçu AlloClient</span>
                </div>
                <div className="grid min-h-[360px] md:grid-cols-[190px_minmax(0,1fr)]">
                  <aside className="hidden border-r bg-card p-4 md:block">
                    <p className="text-sm font-bold">AlloClient</p>
                    <div className="mt-6 space-y-2 text-xs text-muted-foreground">
                      {["Vue d'ensemble", "Appels", "Commandes", "Agent", "Intégrations"].map((item, index) => (
                        <div
                          key={item}
                          className={index === 1 ? "rounded-lg bg-secondary px-3 py-2 font-medium text-foreground" : "px-3 py-2"}
                        >
                          {item}
                        </div>
                      ))}
                    </div>
                  </aside>
                  <div className="p-5 sm:p-7">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Appel en cours
                        </p>
                        <h2 className="mt-1 text-xl font-bold">Votre agent répond avec le contexte utile</h2>
                      </div>
                      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                        En ligne
                      </span>
                    </div>

                    <div className="mt-6 space-y-3">
                      <div className="max-w-[82%] rounded-2xl rounded-tl-md bg-card p-4 text-sm shadow-sm">
                        Bonjour, vous êtes bien chez votre boutique. Comment puis-je vous aider ?
                      </div>
                      <div className="ml-auto max-w-[82%] rounded-2xl rounded-tr-md bg-primary p-4 text-sm text-primary-foreground">
                        Je voudrais savoir où en est ma commande.
                      </div>
                      <div className="max-w-[82%] rounded-2xl rounded-tl-md bg-card p-4 text-sm shadow-sm">
                        Je peux la rechercher. Donnez-moi votre référence de commande et je vérifierai les informations
                        autorisées.
                      </div>
                    </div>

                    <div className="mt-6 grid gap-3 sm:grid-cols-3">
                      {[
                        ["24/7", "prise d'appel"],
                        ["1 espace", "historique centralisé"],
                        ["3+", "connecteurs e-commerce"],
                      ].map(([value, label]) => (
                        <div key={label} className="rounded-xl border bg-card p-3">
                          <p className="font-display text-xl font-bold">{value}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 border-t pt-8 text-sm font-semibold text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground/70">Connecteurs</span>
              {partners.map((partner) => (
                <span key={partner}>{partner}</span>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary">Après le test</Badge>
              <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Créez ensuite votre propre assistant en quelques étapes</h2>
              <p className="mt-3 text-muted-foreground">
                Vous avez entendu l'expérience. L'onboarding l'adapte maintenant à votre entreprise.
              </p>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {quickBenefits.map(({ icon: Icon, title, description }, index) => (
                <article key={title} className="rounded-3xl border bg-card p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-sm font-bold text-muted-foreground/60">0{index + 1}</span>
                  </div>
                  <h3 className="mt-5 text-xl font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </article>
              ))}
            </div>
            <div className="mt-8 text-center">
              <Button asChild size="lg">
                <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                  Commencer la configuration
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section id="capacites" className="scroll-mt-24 bg-secondary/45 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <Badge variant="secondary">Ce que l'agent fait</Badge>
              <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Des réponses reliées aux données que vous autorisez</h2>
              <p className="mt-3 text-muted-foreground">
                L'agent ne remplace pas vos règles métier : il s'appuie dessus et transfère les cas qui doivent rester humains.
              </p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.slice(0, 6).map((capability, index) => {
                const icons = [Search, MessageSquareText, Store, Headphones, ShieldCheck, Workflow];
                const Icon = icons[index] ?? Sparkles;
                return (
                  <article key={capability.id} className="rounded-2xl border bg-card p-5">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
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

        <section id="secteurs" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <Badge variant="secondary">Cas d'usage</Badge>
                <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Les appels répétitifs deviennent des conversations utiles</h2>
              </div>
              <Button asChild variant="outline">
                <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                  Créer mon agent
                </Link>
              </Button>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sectors.map((sector) => (
                <article key={sector.id} className="rounded-2xl border bg-card p-5 shadow-sm">
                  <h3 className="font-display text-lg font-semibold">{sector.name}</h3>
                  <p className="mt-2 text-sm font-medium text-primary">{sector.typicalCall}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{sector.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <AudioSamples />
        <RoiCalculator />

        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary">Scénarios illustratifs</Badge>
              <h2 className="mt-4 text-3xl font-bold sm:text-4xl">À quoi ressemble le résultat côté équipe</h2>
              <p className="mt-3 text-muted-foreground">
                Les exemples ci-dessous sont illustratifs et servent à montrer les usages possibles.
              </p>
            </div>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {testimonials.map((item) => (
                <figure key={item.id} className="rounded-2xl border bg-card p-6 shadow-sm">
                  <div className="flex gap-1 text-primary">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <blockquote className="mt-4 text-sm leading-relaxed">« {item.quote} »</blockquote>
                  <p className="mt-4 font-display text-sm font-semibold text-primary">{item.metric}</p>
                  <figcaption className="mt-4 border-t pt-4 text-xs text-muted-foreground">
                    {item.role}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <Pricing />

        <section id="faq" className="scroll-mt-24 bg-secondary/45 py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center">
              <Badge variant="secondary">FAQ</Badge>
              <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Questions fréquentes</h2>
            </div>
            <Accordion type="single" collapsible className="mt-8 rounded-2xl border bg-card px-5">
              {faq.map((item) => (
                <AccordionItem key={item.id} value={item.id}>
                  <AccordionTrigger className="text-left font-display">{item.question}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{item.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="relative overflow-hidden border-t py-16 sm:py-24">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-primary/20 via-signal/10 to-transparent"
          />
          <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
            <Badge variant="secondary">Vous avez entendu la différence ?</Badge>
            <h2 className="mt-5 text-3xl font-bold sm:text-5xl">Créez maintenant l'assistant de votre entreprise.</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Entrez votre site pendant l'onboarding, personnalisez l'agent, puis activez votre numéro quand vous êtes prêt.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                  Créer mon agent
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/demo">Voir la démo</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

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
              L'accueil téléphonique IA relié aux données autorisées de votre boutique.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground md:justify-end">
            <Link to="/demo" className="hover:text-foreground">Démo</Link>
            <Link to="/auth" className="hover:text-foreground">Connexion</Link>
            <a href="#capacites" className="hover:text-foreground">Fonctions</a>
            <a href="#tarifs" className="hover:text-foreground">Tarifs</a>
            <Link to="/mentions-legales" className="hover:text-foreground">Mentions légales</Link>
            <Link to="/confidentialite" className="hover:text-foreground">Confidentialité</Link>
            <Link to="/cgv" className="hover:text-foreground">CGV</Link>
          </nav>
        </div>
        <p className="mx-auto mt-8 max-w-6xl px-4 text-xs text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} AlloClient.
        </p>
      </footer>
    </div>
  );
}
