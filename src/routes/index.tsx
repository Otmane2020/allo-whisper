import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Clock3,
  Headphones,
  LoaderCircle,
  MessageSquareText,
  Phone,
  PhoneOutgoing,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Workflow,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { SiteHeader } from "@/components/site-header";
import { LogoMark } from "@/components/logo-mark";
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
import { getPublicDemoInboundNumber, requestPublicTestCall } from "@/lib/gateway.functions";
import { cn } from "@/lib/utils";

function formatFrPhone(e164: string) {
  const digits = e164.replace(/^\+33/, "0");
  return digits.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
}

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

const partners = ["Shopify", "WooCommerce", "PrestaShop"];

const HERO_WAVEFORM = [
  12, 30, 23, 19, 26, 31, 22, 30, 53, 65, 72, 53, 35, 24, 52, 55, 54, 37, 24, 19, 19, 33, 40, 50,
];

const quickBenefits = [
  {
    title: "Entrez votre site",
    description:
      "L'IA analyse les pages publiques de votre entreprise et prépare un premier assistant personnalisé.",
  },
  {
    title: "Personnalisez l'assistant",
    description:
      "Choisissez son accueil, son ton, sa voix, ses connaissances et les règles de transfert.",
  },
  {
    title: "Testez puis activez",
    description:
      "Écoutez le résultat au téléphone, puis choisissez votre numéro et votre forfait quand vous êtes prêt.",
  },
];

function LandingPage() {
  const runPublicDemoCall = useServerFn(requestPublicTestCall);
  const loadInboundNumber = useServerFn(getPublicDemoInboundNumber);
  const [phone, setPhone] = useState("");
  const [calling, setCalling] = useState(false);
  const [callResult, setCallResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testMode, setTestMode] = useState<"callback" | "inbound">("callback");

  const { data: inboundData } = useQuery({
    queryKey: ["public-demo-inbound-number"],
    queryFn: () => loadInboundNumber(),
    staleTime: 5 * 60 * 1000,
  });
  const inboundNumber = inboundData?.phone ?? null;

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
        message:
          "Impossible de lancer l'appel test pour le moment. Réessayez dans quelques instants.",
      });
    } finally {
      setCalling(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main>
        <section className="bg-background">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-16 px-6 pt-6 sm:px-10 lg:flex-row lg:items-center lg:gap-16 lg:px-20 lg:pt-6">
            <div className="flex flex-1 flex-col gap-7">
              <div
                className="inline-flex w-fit items-center gap-2.5 self-start rounded-full border border-[#DDD8C8] bg-card px-[18px] py-0 font-mono text-[13px] text-[#3E4B44]"
                style={{ height: 40 }}
              >
                <span className="live-dot h-2 w-2 rounded-full bg-[#7CB518]" />
                Testez réellement la voix avant de vous inscrire
              </div>

              <h1 className="font-display text-[44px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl lg:text-[72px] lg:leading-[1.02]">
                Ne manquez plus un appel client.{" "}
                <span className="rounded-2xl bg-accent px-3.5 py-0.5 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
                  L'IA décroche pour vous.
                </span>
              </h1>

              <p className="max-w-[620px] text-lg leading-relaxed text-[#3E4B44] sm:text-xl">
                Testez AlloClient comme un vrai client : appelez directement Léa ou recevez
                un appel de démonstration. Aucune inscription n'est nécessaire.
              </p>

              <div
                className="grid w-full max-w-[620px] grid-cols-1 gap-2 sm:grid-cols-2"
                role="group"
                aria-label="Choisir comment tester AlloClient"
              >
                  <button
                    type="button"
                    onClick={() => setTestMode("inbound")}
                    aria-pressed={testMode === "inbound"}
                    className={cn(
                      "flex min-h-[68px] items-center gap-3 rounded-[20px] border-2 px-4 py-3 text-left transition-all",
                      testMode === "inbound"
                        ? "border-ink bg-ink text-ink-foreground shadow-[4px_4px_0_var(--accent)]"
                        : "border-[#DDD8C8] bg-card text-ink hover:border-ink/50",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                        testMode === "inbound" ? "bg-white/10 text-accent" : "bg-[#F1EEE3]",
                      )}
                    >
                      <Phone className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-base font-bold">Appeler</span>
                      <span
                        className={cn(
                          "mt-0.5 block text-xs",
                          testMode === "inbound" ? "text-ink-foreground/70" : "text-[#56635C]",
                        )}
                      >
                        Vous appelez directement Léa
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTestMode("callback")}
                    aria-pressed={testMode === "callback"}
                    className={cn(
                      "flex min-h-[68px] items-center gap-3 rounded-[20px] border-2 px-4 py-3 text-left transition-all",
                      testMode === "callback"
                        ? "border-ink bg-ink text-ink-foreground shadow-[4px_4px_0_var(--accent)]"
                        : "border-[#DDD8C8] bg-card text-ink hover:border-ink/50",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                        testMode === "callback" ? "bg-white/10 text-accent" : "bg-[#F1EEE3]",
                      )}
                    >
                      <PhoneOutgoing className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-base font-bold">Recevoir un appel</span>
                      <span
                        className={cn(
                          "mt-0.5 block text-xs",
                          testMode === "callback" ? "text-ink-foreground/70" : "text-[#56635C]",
                        )}
                      >
                        Entrez votre numéro, on vous appelle
                      </span>
                    </span>
                  </button>
              </div>

              {testMode === "inbound" ? (
                inboundNumber ? (
                <div className="flex max-w-[620px] flex-col gap-3">
                  <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#56635C]">
                    Composez ce numéro
                  </span>
                  <a
                    href={`tel:${inboundNumber}`}
                    className="flex w-full items-center gap-3 rounded-[24px] border-2 border-foreground bg-card p-3 shadow-[5px_5px_0_var(--accent)] transition-transform hover:-translate-y-0.5 sm:gap-4 sm:p-4"
                  >
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ink text-accent">
                      <Phone className="h-6 w-6" />
                    </span>
                    <span className="flex flex-col">
                      <span className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                        {formatFrPhone(inboundNumber)}
                      </span>
                      <span className="text-sm text-[#56635C]">
                        Appel gratuit, l'agent répond immédiatement
                      </span>
                    </span>
                  </a>
                  <span className="text-[13px] leading-relaxed text-[#56635C]">
                    Depuis votre téléphone : appuyez pour composer directement le numéro de
                    démonstration.
                  </span>
                </div>
                ) : (
                  <div className="flex max-w-[620px] items-center gap-3 rounded-[24px] border-2 border-[#DDD8C8] bg-card p-4 text-sm text-[#56635C]">
                    <LoaderCircle className="h-5 w-5 animate-spin" />
                    Chargement du numéro de démonstration…
                  </div>
                )
              ) : (
                <form
                  id="test-ia"
                  onSubmit={startPhoneDemo}
                  className="flex max-w-[620px] flex-col gap-3"
                >
                  <label
                    htmlFor="tel"
                    className="font-mono text-xs uppercase tracking-[0.14em] text-[#56635C]"
                  >
                    Votre numéro de téléphone
                  </label>
                  <div className="rounded-[24px] border-2 border-foreground bg-card p-2.5 shadow-[5px_5px_0_var(--accent)] sm:p-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-14 shrink-0 items-center gap-2 rounded-2xl bg-[#F1EEE3] px-3 font-mono text-[15px] sm:px-4">
                        <span className="text-xl" aria-hidden>
                          🇫🇷
                        </span>
                        +33
                      </span>
                      <Input
                        id="tel"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="6 12 34 56 78"
                        aria-label="Votre numéro de téléphone"
                        className="h-14 min-w-0 flex-1 border-0 bg-transparent px-1 font-mono text-base shadow-none focus-visible:ring-0 sm:text-lg"
                      />
                    </div>
                    <Button
                      type="submit"
                      className="mt-2 h-14 w-full rounded-2xl px-5 text-base font-bold"
                      disabled={calling || phone.trim().length < 6}
                    >
                      <PhoneOutgoing className="mr-2 h-5 w-5 shrink-0" />
                      <span>{calling ? "Demande en cours…" : "Recevoir l'appel"}</span>
                    </Button>
                  </div>
                  <span className="text-[13px] leading-relaxed text-[#56635C]">
                    En demandant l'appel, vous acceptez d'être contacté sur ce numéro pour cette
                    démonstration.
                  </span>
                </form>
              )}

              {testMode === "callback" && callResult ? (
                <div
                  aria-live="polite"
                  className={`max-w-[620px] rounded-2xl border px-4 py-3 text-sm ${
                    callResult.ok
                      ? "border-primary/25 bg-primary/5 text-foreground"
                      : "bg-secondary/60 text-muted-foreground"
                  }`}
                >
                  <p className="font-semibold">
                    {callResult.ok
                      ? "Votre demande est bien partie."
                      : "L'appel n'a pas été lancé."}
                  </p>
                  <p className="mt-1">{callResult.message}</p>
                  {callResult.ok ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Gardez votre téléphone à portée de main et décrochez l'appel provenant de
                      notre ligne de démonstration.
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setCallResult(null);
                          document.getElementById("tel")?.focus();
                        }}
                      >
                        Réessayer l'appel
                      </Button>
                      <Link
                        to="/demo"
                        className="text-xs font-semibold underline underline-offset-4"
                      >
                        Tester dans le navigateur
                      </Link>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-6">
                <span className="inline-flex items-center gap-2 text-sm text-[#3E4B44]">
                  <Check className="h-[18px] w-[18px]" />
                  Test avant inscription
                </span>
                <span className="inline-flex items-center gap-2 text-sm text-[#3E4B44]">
                  <Clock3 className="h-[18px] w-[18px]" />
                  Appel en quelques secondes
                </span>
                <Link
                  to="/auth"
                  search={{ mode: "signup", next: "/onboarding" }}
                  className="inline-flex items-center gap-2 text-[15px] font-semibold underline underline-offset-[5px]"
                >
                  Créer directement mon assistant
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3.5 pt-2 text-sm text-[#56635C]">
                <span className="font-mono text-xs uppercase tracking-[0.12em]">Connecté à</span>
                {partners.map((partner, index) => (
                  <span key={partner} className="flex items-center gap-3.5">
                    <span className="font-display text-xl font-semibold text-foreground">
                      {partner}
                    </span>
                    {index < partners.length - 1 ? <span className="text-[#B9B4A2]">·</span> : null}
                  </span>
                ))}
              </div>
            </div>

            <div className="w-full flex-none rounded-[32px] border border-border bg-card p-7 shadow-[0_30px_80px_rgba(20,32,27,0.10)] lg:w-[520px]">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="font-display text-2xl font-bold">
                    {calling
                      ? "Connexion à la ligne…"
                      : callResult?.ok
                        ? "Votre appel est demandé"
                        : "Exemple de conversation"}
                  </span>
                  <span className="text-[15px] text-[#56635C]">
                    {callResult?.ok
                      ? "Votre téléphone va sonner dans quelques secondes"
                      : "Découvrez comment l'agent répond à vos clients"}
                  </span>
                </div>
                <Badge variant={callResult?.ok ? "success" : "secondary"} className="gap-2">
                  {calling ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span
                      className={`h-2 w-2 rounded-full ${callResult?.ok ? "live-dot bg-[#5E9A00]" : "bg-muted-foreground/50"}`}
                    />
                  )}
                  {calling ? "Envoi" : callResult?.ok ? "Demandé" : "Aperçu"}
                </Badge>
              </div>

              <div
                className="mt-[18px] flex h-16 items-center justify-between rounded-[18px] bg-ink px-5"
                aria-hidden="true"
              >
                {HERO_WAVEFORM.map((height, index) => (
                  <div
                    key={index}
                    className="waveform-bar w-1.5 rounded-full bg-accent"
                    style={{
                      height: `${height}px`,
                      animationDelay: `-${(index * 0.14).toFixed(2)}s`,
                    }}
                  />
                ))}
              </div>

              <div className="mt-[18px] flex flex-col gap-3">
                <div className="max-w-[88%] self-start rounded-tl-md rounded-[20px] bg-[#F3F1E8] px-[18px] py-3.5 text-base leading-relaxed">
                  Bonjour, vous êtes bien chez votre boutique. Comment puis-je vous aider ?
                </div>
                <div className="max-w-[88%] self-end rounded-tr-md rounded-[20px] bg-ink px-[18px] py-3.5 text-base leading-relaxed text-ink-foreground">
                  Je voudrais savoir où en est ma commande.
                </div>
                <div className="max-w-[88%] self-start rounded-tl-md rounded-[20px] bg-[#F3F1E8] px-[18px] py-3.5 text-base leading-relaxed">
                  Je peux la rechercher. Donnez-moi votre référence de commande et je vérifierai les
                  informations autorisées.
                </div>
              </div>

              <div className="mt-[18px] grid grid-cols-3 gap-3">
                {[
                  ["24/7", "prise d'appel"],
                  ["1 espace", "historique centralisé"],
                  ["3+", "connecteurs e-commerce"],
                ].map(([value, label]) => (
                  <div
                    key={label}
                    className="flex flex-col gap-0.5 rounded-2xl border border-border bg-background p-3.5"
                  >
                    <span className="font-display text-[26px] font-bold">{value}</span>
                    <span className="text-[13px] text-[#56635C]">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-card py-24">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-6 sm:px-10 lg:px-20">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="flex max-w-[860px] flex-col gap-4">
                <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#56635C]">
                  Après le test
                </span>
                <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
                  Créez ensuite votre propre assistant en{" "}
                  <span className="rounded-2xl bg-accent px-3 py-0.5">quelques étapes</span>
                </h2>
              </div>
              <p className="max-w-[380px] text-lg leading-relaxed text-[#56635C]">
                Vous avez entendu l'expérience. L'onboarding l'adapte maintenant à votre entreprise.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {quickBenefits.map(({ title, description }, index) => (
                <article
                  key={title}
                  className="flex flex-col gap-4 rounded-[28px] border border-border bg-background p-8"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink font-mono text-lg text-accent">
                    0{index + 1}
                  </span>
                  <h3 className="font-display text-[28px] font-bold tracking-[-0.015em]">
                    {title}
                  </h3>
                  <p className="text-[17px] leading-relaxed text-[#56635C]">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="capacites" className="scroll-mt-24 bg-background py-24">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-6 sm:px-10 lg:px-20">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="flex max-w-[820px] flex-col gap-4">
                <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#56635C]">
                  Ce que l'agent fait
                </span>
                <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
                  Des réponses reliées aux{" "}
                  <span className="rounded-2xl bg-accent px-3 py-0.5">
                    données que vous autorisez
                  </span>
                </h2>
              </div>
              <p className="max-w-[420px] text-lg leading-relaxed text-[#56635C]">
                L'agent ne remplace pas vos règles métier : il s'appuie dessus et transfère les cas
                qui doivent rester humains.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.slice(0, 6).map((capability, index) => {
                const icons = [Search, MessageSquareText, Store, Headphones, ShieldCheck, Workflow];
                const Icon = icons[index] ?? Sparkles;
                const isLast = index === 5;
                return (
                  <article
                    key={capability.id}
                    className={cn(
                      "flex min-h-[220px] flex-col gap-3 rounded-3xl border border-border p-7",
                      isLast ? "bg-ink text-ink-foreground" : "bg-card",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-12 w-12 place-items-center rounded-2xl",
                        isLast ? "bg-accent text-ink" : "bg-accent/60 text-ink",
                      )}
                    >
                      <Icon className="h-6 w-6" />
                    </span>
                    <h3 className="font-display text-xl font-bold tracking-[-0.01em]">
                      {capability.title}
                    </h3>
                    <p
                      className={cn(
                        "text-base leading-relaxed",
                        isLast ? "text-ink-foreground/70" : "text-[#56635C]",
                      )}
                    >
                      {capability.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="secteurs" className="scroll-mt-24 bg-card py-24">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-6 sm:px-10 lg:px-20">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="flex max-w-[860px] flex-col gap-4">
                <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#56635C]">
                  Cas d'usage
                </span>
                <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
                  Les appels répétitifs deviennent des{" "}
                  <span className="rounded-2xl bg-accent px-3 py-0.5">conversations utiles</span>
                </h2>
              </div>
              <Button asChild>
                <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                  Créer mon agent
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="flex flex-col border-b border-border">
              {sectors.map((sector, index) => (
                <div
                  key={sector.id}
                  className="flex flex-col gap-2 border-t border-border py-6 sm:flex-row sm:items-center sm:gap-10"
                >
                  <span className="w-10 shrink-0 font-mono text-sm text-[#56635C]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="flex w-full flex-col gap-1.5 sm:w-[420px] sm:shrink-0">
                    <span className="font-mono text-xs uppercase tracking-[0.12em] text-[#56635C]">
                      {sector.name}
                    </span>
                    <span className="font-display text-2xl font-bold tracking-[-0.02em] sm:text-[32px]">
                      {sector.typicalCall}
                    </span>
                  </div>
                  <span className="flex-1 text-base leading-relaxed text-[#3E4B44]">
                    {sector.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <AudioSamples />
        <RoiCalculator />

        <section className="bg-background py-24">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-6 sm:px-10 lg:px-20">
            <div className="mx-auto max-w-2xl text-center">
              <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#56635C]">
                Scénarios illustratifs
              </span>
              <h2 className="mt-4 font-display text-4xl font-bold tracking-[-0.025em] sm:text-5xl">
                À quoi ressemble le résultat côté équipe
              </h2>
              <p className="mt-3 text-lg text-[#56635C]">
                Les exemples ci-dessous sont illustratifs et servent à montrer les usages possibles.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {testimonials.map((item) => (
                <figure key={item.id} className="rounded-3xl border border-border bg-card p-7">
                  <div className="flex gap-1 text-ink">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <blockquote className="mt-4 text-[15px] leading-relaxed">
                    « {item.quote} »
                  </blockquote>
                  <p className="mt-4 font-display text-sm font-bold">{item.metric}</p>
                  <figcaption className="mt-4 border-t border-border pt-4 text-xs text-[#56635C]">
                    {item.role}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <Pricing />

        <section id="faq" className="scroll-mt-24 bg-background py-24">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-20 px-6 sm:px-10 lg:flex-row lg:px-20">
            <div className="flex w-full max-w-[380px] flex-none flex-col gap-4">
              <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#56635C]">
                FAQ
              </span>
              <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
                Questions <span className="rounded-2xl bg-accent px-3 py-0.5">fréquentes</span>
              </h2>
            </div>
            <Accordion type="single" collapsible className="flex-1 border-b border-[#DDD8C8]">
              {faq.map((item) => (
                <AccordionItem key={item.id} value={item.id} className="border-t border-[#DDD8C8]">
                  <AccordionTrigger className="group py-6 text-left font-display text-2xl font-semibold tracking-[-0.01em] hover:no-underline [&>svg]:hidden">
                    {item.question}
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-mono text-xl text-accent">
                      <span className="group-data-[state=open]:hidden">+</span>
                      <span className="hidden group-data-[state=open]:inline">−</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-6 pr-16 text-[17px] leading-relaxed text-[#3E4B44]">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="bg-accent py-24 text-ink">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-14 px-6 sm:px-10 lg:px-20">
            <div className="flex flex-col gap-4">
              <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#33420A]">
                Vous avez entendu la différence ?
              </span>
              <h2 className="max-w-[1000px] font-display text-4xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl">
                Créez maintenant l'assistant de votre entreprise.
              </h2>
            </div>
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <p className="max-w-[620px] text-lg leading-relaxed text-[#33420A]">
                Entrez votre site pendant l'onboarding, personnalisez l'agent, puis activez votre
                numéro quand vous êtes prêt.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-[60px] px-8 text-base">
                  <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                    Créer mon agent
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-[60px] border-2 border-ink bg-transparent px-8 text-base text-ink hover:bg-ink/10"
                >
                  <Link to="/demo">Voir la démo</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-ink py-14 text-ink-foreground">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-12 px-6 sm:px-10 lg:flex-row lg:items-start lg:px-20">
          <div className="flex max-w-[420px] flex-col gap-4">
            <div className="flex items-center gap-3">
              <LogoMark inverted />
              <span className="font-display text-2xl font-bold tracking-tight">AlloClient</span>
            </div>
            <p className="text-base leading-relaxed text-ink-foreground/70">
              L'accueil téléphonique IA relié aux données autorisées de votre boutique.
            </p>
          </div>
          <nav className="flex gap-16 text-base text-ink-foreground/85">
            <div className="flex flex-col gap-1">
              <Link to="/demo" className="inline-flex h-11 items-center hover:text-ink-foreground">
                Démo
              </Link>
              <Link to="/auth" className="inline-flex h-11 items-center hover:text-ink-foreground">
                Connexion
              </Link>
              <a
                href="#capacites"
                className="inline-flex h-11 items-center hover:text-ink-foreground"
              >
                Fonctions
              </a>
              <a href="#tarifs" className="inline-flex h-11 items-center hover:text-ink-foreground">
                Tarifs
              </a>
            </div>
            <div className="flex flex-col gap-1">
              <Link
                to="/mentions-legales"
                className="inline-flex h-11 items-center hover:text-ink-foreground"
              >
                Mentions légales
              </Link>
              <Link
                to="/confidentialite"
                className="inline-flex h-11 items-center hover:text-ink-foreground"
              >
                Confidentialité
              </Link>
              <Link to="/cgv" className="inline-flex h-11 items-center hover:text-ink-foreground">
                CGV
              </Link>
            </div>
          </nav>
        </div>
        <p className="mx-auto mt-10 max-w-[1440px] px-6 font-mono text-[13px] text-ink-foreground/50 sm:px-10 lg:px-20">
          © {new Date().getFullYear()} AlloClient
        </p>
      </footer>
    </div>
  );
}
