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
import { ProductShowcase } from "@/components/landing/product-showcase";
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
import {
  getPublicDemoCallStatus,
  getPublicDemoInboundNumber,
  requestPublicTestCall,
} from "@/lib/gateway.functions";
import { cn } from "@/lib/utils";

function normalizeLandingFrPhone(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("0033")) digits = digits.slice(4);
  else if (digits.startsWith("33") && digits.length >= 11) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

function isValidLandingFrPhone(value: string) {
  return /^[1-9]\d{8}$/.test(normalizeLandingFrPhone(value));
}

function formatFrPhone(e164: string) {
  const digits = e164.replace(/^\+33/, "0");
  return digits.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Standard téléphonique IA dès 19,99 €/mois | AlloClient" },
      {
        name: "description",
        content:
          "Standard téléphonique IA AlloClient dès 19,99 €/mois : réception des appels sans quota, transfert humain, forfaits avec minutes sortantes selon l'offre et recharge optionnelle.",
      },
      {
        property: "og:title",
        content: "Standard téléphonique IA dès 19,99 €/mois | AlloClient",
      },
      {
        property: "og:description",
        content:
          "Testez AlloClient gratuitement puis démarrez à 19,99 €/mois. Réception sans quota d'appels entrants, formules pour les appels sortants et recharge optionnelle selon le forfait.",
      },
      { name: "keywords", content: "standard téléphonique IA, agent vocal IA, réception téléphonique 24/7, accueil téléphonique IA, centre d'appels IA" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const partners = [
  { name: "Shopify", logo: "https://cdn.simpleicons.org/shopify/95BF47" },
  { name: "WooCommerce", logo: "https://cdn.simpleicons.org/woocommerce/96588A" },
  { name: "PrestaShop", logo: "https://cdn.simpleicons.org/prestashop/000000" },
];

const HERO_WAVEFORM = [
  12, 30, 23, 19, 26, 31, 22, 30, 53, 65, 72, 53, 35, 24, 52, 55, 54, 37, 24, 19, 19, 33, 40, 50,
];

const whyAlloClient = [
  {
    title: "Évitez un recrutement uniquement pour décrocher",
    description:
      "Automatisez l'accueil et les demandes simples sans créer immédiatement un poste dédié au téléphone ni les charges fixes qui vont avec.",
    icon: Headphones,
  },
  {
    title: "Disponible 24 h/24 et 7 j/7",
    description:
      "Selon votre configuration, l'agent peut répondre en dehors des horaires, pendant les rendez-vous ou quand votre équipe n'est pas disponible.",
    icon: Clock3,
  },
  {
    title: "Moins d'interruptions pour votre équipe",
    description:
      "L'agent traite les demandes répétitives et laisse vos collaborateurs se concentrer sur les clients et les tâches qui exigent vraiment un humain.",
    icon: Workflow,
  },
  {
    title: "L'humain reste dans la boucle",
    description:
      "Quand une situation nécessite un conseiller, AlloClient peut transférer ou organiser la suite au lieu de prétendre tout résoudre seul.",
    icon: ShieldCheck,
  },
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
  const loadPublicDemoCallStatus = useServerFn(getPublicDemoCallStatus);
  const loadInboundNumber = useServerFn(getPublicDemoInboundNumber);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [calling, setCalling] = useState(false);
  const [callResult, setCallResult] = useState<{
    ok: boolean;
    message: string;
    callId?: string;
  } | null>(null);

  const { data: inboundData } = useQuery({
    queryKey: ["public-demo-inbound-number"],
    queryFn: () => loadInboundNumber(),
    staleTime: 5 * 60 * 1000,
  });
  const inboundNumber = inboundData?.phone ?? null;

  const callStatusQuery = useQuery({
    queryKey: ["public-demo-call-status", callResult?.callId],
    queryFn: () =>
      loadPublicDemoCallStatus({
        data: { callId: callResult?.callId ?? "" },
      }),
    enabled: Boolean(callResult?.ok && callResult.callId),
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      return ["ended", "failed", "stalled", "unknown"].includes(state ?? "") ? false : 1_500;
    },
    staleTime: 0,
  });
  const callDelivery = callStatusQuery.data;
  const callFailed =
    !callResult?.ok ||
    callDelivery?.state === "failed" ||
    callDelivery?.state === "stalled" ||
    callDelivery?.state === "unknown";
  const callDispatched = callDelivery?.state === "dispatched";
  const callLive = callDelivery?.state === "live";
  const callEnded = callDelivery?.state === "ended";
  const callPending = Boolean(
    callResult?.ok && callResult.callId && !callFailed && !callLive && !callEnded,
  );
  const queuePosition =
    callDelivery?.state === "queued" && "queuePosition" in callDelivery
      ? callDelivery.queuePosition
      : null;
  const callHeading = callFailed
    ? "L'appel n'a pas pu aboutir."
    : callEnded
      ? "Appel terminé."
      : callLive
        ? "Appel en cours."
        : callDispatched
          ? "Votre téléphone sonne."
          : callDelivery?.state === "processing"
            ? "Votre appel quitte la file."
            : callDelivery?.state === "queued"
              ? queuePosition
                ? `En file d'attente · position ${queuePosition}`
                : "En file d'attente."
              : "Demande enregistrée.";
  const callMessage = callDelivery?.message ?? callResult?.message;

  const startPhoneDemo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (calling) return;
    if (!isValidLandingFrPhone(phone)) {
      setCallResult({
        ok: false,
        message: "Entrez un numéro français valide, par exemple 06 12 34 56 78.",
      });
      document.getElementById("tel")?.focus();
      return;
    }
    setCalling(true);
    setCallResult(null);
    try {
      const result = await runPublicDemoCall({
        data: { phone, consent: true, website: "", email: email.trim() || undefined },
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
      <div className="border-b border-ink/10 bg-accent text-ink">
        <div className="mx-auto flex min-h-10 max-w-[1440px] flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-2 text-center text-sm font-semibold sm:px-10">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>Offre de lancement : frais d'installation offerts</span>
          <span className="hidden text-ink/55 sm:inline">·</span>
          <span className="font-normal">jusqu'à 99 € économisés</span>
          <a href="#tarifs" className="ml-1 underline underline-offset-4">
            Voir l'offre
          </a>
        </div>
      </div>
      <SiteHeader />

      <main>
        <section className="bg-background">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-10 px-4 pb-12 pt-4 sm:gap-12 sm:px-6 sm:pt-6 lg:flex-row lg:items-center lg:gap-16 lg:px-20 lg:pb-16">
            <div className="flex min-w-0 flex-1 flex-col gap-5 sm:gap-7">
              <div
                className="inline-flex w-fit items-center gap-2.5 self-start rounded-full border border-[#DDD8C8] bg-card px-[18px] py-0 font-mono text-[13px] text-[#3E4B44]"
                style={{ height: 40 }}
              >
                <span className="live-dot h-2 w-2 rounded-full bg-[#7CB518]" />
                Démo gratuite · sans carte bancaire · sans inscription
              </div>

              <h1 className="font-display text-[36px] font-extrabold leading-[1.04] tracking-[-0.035em] min-[390px]:text-[40px] sm:text-6xl lg:text-[72px] lg:leading-[1.02]">
                Arrêtez de perdre des clients{" "}
                <span className="rounded-2xl bg-accent px-3.5 py-0.5 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
                  quand personne ne décroche.
                </span>
              </h1>

              <p className="max-w-[660px] text-base leading-relaxed text-[#3E4B44] sm:text-xl">
                AlloClient prend vos appels quand votre équipe ne peut pas répondre, peut rester disponible 24 h/24 et 7 j/7 selon votre configuration, et évite de recruter une personne uniquement pour le décroché.
              </p>

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-ink sm:text-base">
                <span>✓ Réception IA sans quota d'appels entrants</span>
                <span>✓ Dès 19,99 €/mois · options d'appels sortants selon le forfait</span>
                <span>✓ Recharge automatique optionnelle · sans engagement</span>
              </div>

              <p className="max-w-[620px] text-sm leading-relaxed text-[#56635C] sm:text-base">
                Testez-le sur votre propre téléphone maintenant : vous saurez en quelques secondes si l'expérience est assez naturelle pour vos clients.
              </p>

              <form
                id="test-ia"
                onSubmit={startPhoneDemo}
                className="w-full max-w-[560px]"
              >
                <div className="overflow-hidden rounded-[24px] border-2 border-ink bg-card shadow-[4px_4px_0_var(--accent)] sm:rounded-[30px] sm:shadow-[7px_7px_0_var(--accent)]">
                  <div className="border-b border-border bg-ink px-5 py-4 text-ink-foreground sm:px-6">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-ink">
                        <PhoneOutgoing className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="font-display text-lg font-bold">Voyez ce qu'un client entend vraiment</p>
                        <p className="text-xs text-ink-foreground/65">
                          Olivia vous appelle : aucun formulaire interminable, aucun compte à créer.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5">
                    <label
                      htmlFor="tel"
                      className="mb-2 block text-sm font-semibold text-foreground"
                    >
                      Sur quel numéro Olivia doit-elle vous appeler ?
                    </label>

                    <div className="flex min-w-0 items-center gap-2 rounded-[18px] border-2 border-ink/15 bg-[#F7F5EE] px-3 transition focus-within:border-ink">
                      <span className="inline-flex h-14 shrink-0 items-center gap-2 border-r border-[#D9D4C4] pr-3 font-mono text-[15px] text-ink">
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
                        onChange={(event) => {
                          setPhone(event.target.value);
                          if (callResult && !callResult.ok) setCallResult(null);
                        }}
                        maxLength={20}
                        aria-invalid={phone.length > 0 && !isValidLandingFrPhone(phone)}
                        placeholder="6 12 34 56 78"
                        aria-label="Votre numéro de téléphone"
                        className="h-14 min-w-0 flex-1 border-0 bg-transparent px-1 font-mono text-base shadow-none placeholder:text-[#8B918C] focus-visible:ring-0 sm:text-lg"
                      />
                    </div>

                    <label
                      htmlFor="demo-email"
                      className="mb-2 mt-3 block text-sm font-semibold text-foreground"
                    >
                      E-mail (optionnel)
                    </label>
                    <Input
                      id="demo-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      maxLength={200}
                      placeholder="vous@entreprise.fr"
                      aria-label="Votre e-mail (optionnel)"
                      className="h-12 rounded-[18px] border-2 border-ink/15 bg-[#F7F5EE] px-3 font-mono text-[15px] shadow-none placeholder:text-[#8B918C] focus-visible:ring-0"
                    />
                    <p className="mt-1.5 text-center text-[12px] text-[#56635C]">
                      Pour recevoir un lien direct vers votre compte si vous voulez continuer plus tard.
                    </p>

                    <Button
                      type="submit"
                      className="mt-3 h-14 w-full rounded-[18px] bg-accent px-5 text-base font-extrabold text-ink shadow-sm hover:bg-accent/90 disabled:opacity-100"
                      disabled={calling}
                    >
                      {calling ? (
                        <LoaderCircle className="mr-2 h-5 w-5 shrink-0 animate-spin" />
                      ) : (
                        <PhoneOutgoing className="mr-2 h-5 w-5 shrink-0" />
                      )}
                      <span>
                        {calling ? "Olivia prépare votre appel…" : "Tester AlloClient gratuitement"}
                      </span>
                    </Button>

                    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] text-[#56635C]">
                      <span>✓ Gratuit</span>
                      <span>✓ Sans inscription</span>
                      <span>✓ Appel en quelques secondes</span>
                    </div>

                    <div
                      aria-live="polite"
                      className={cn(
                        "mt-4 overflow-hidden rounded-[18px] border",
                        callFailed && callResult
                          ? "border-destructive/25 bg-destructive/5"
                          : callLive || callEnded
                            ? "border-primary/25 bg-primary/5"
                            : callPending || calling
                              ? "border-amber-300 bg-amber-50"
                              : "border-border bg-[#F7F5EE]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-2">
                          {calling || callPending ? (
                            <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" />
                          ) : (
                            <span
                              className={cn(
                                "h-2.5 w-2.5 shrink-0 rounded-full",
                                callFailed && callResult
                                  ? "bg-destructive"
                                  : callDispatched
                                    ? "live-dot bg-[#5E9A00]"
                                    : "bg-[#5E9A00]",
                              )}
                            />
                          )}
                          <span className="font-display text-sm font-bold">
                            {calling
                              ? "Envoi de la demande"
                              : callDelivery?.state === "queued"
                                ? "En file d’attente"
                                : callDelivery?.state === "processing"
                                  ? "Appel en préparation"
                                  : callDispatched
                                    ? "Sonnerie en cours"
                                    : callLive
                                      ? "Appel en cours"
                                      : callEnded
                                        ? "Appel terminé"
                                        : callFailed && callResult
                                          ? "Appel non abouti"
                                          : "Ligne disponible"}
                          </span>
                        </div>
                        <Badge
                          variant={callLive || callEnded ? "success" : "secondary"}
                          className="shrink-0"
                        >
                          {callDelivery?.state === "queued"
                            ? queuePosition
                              ? `File · #${queuePosition}`
                              : "File d’attente"
                            : callDelivery?.state === "processing"
                              ? "Préparation"
                              : callDispatched
                                ? "Sonnerie"
                                : callLive
                                  ? "En ligne"
                                  : callEnded
                                    ? "Terminé"
                                    : callFailed && callResult
                                      ? "Erreur"
                                      : "Disponible"}
                        </Badge>
                      </div>

                      {callResult ? (
                        <div className="border-t border-current/10 px-4 py-3 text-sm">
                          <p className="font-semibold">{callHeading}</p>
                          {callMessage ? <p className="mt-1">{callMessage}</p> : null}
                          {callDelivery?.state === "queued" ? (
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              Ne relancez pas la demande : votre appel partira automatiquement dès que la ligne sera libre.
                            </p>
                          ) : callDispatched ? (
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              Gardez votre téléphone à portée de main. AlloClient compose votre numéro.
                            </p>
                          ) : callLive ? (
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              Vous êtes connecté à Olivia. Le statut passera automatiquement à « Terminé » quand l’appel se termine.
                            </p>
                          ) : callEnded ? (
                            <div className="mt-3">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setCallResult(null);
                                  document.getElementById("tel")?.focus();
                                }}
                              >
                                Relancer un appel
                              </Button>
                            </div>
                          ) : callFailed ? (
                            <div className="mt-3 flex flex-wrap items-center gap-3">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => {
                                  setCallResult(null);
                                  document.getElementById("tel")?.focus();
                                }}
                              >
                                Réessayer l’appel
                              </Button>
                              <Link
                                to="/demo"
                                className="text-xs font-semibold underline underline-offset-4"
                              >
                                Tester dans le navigateur
                              </Link>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    {inboundNumber ? (
                      <div className="mt-4 border-t border-border pt-4">
                        <p className="mb-2 text-center text-xs text-muted-foreground">
                          Vous préférez appeler vous-même ?
                        </p>
                        <a
                          href={`tel:${inboundNumber}`}
                          className="group flex h-12 w-full items-center justify-center gap-2 rounded-[16px] border-2 border-ink bg-background text-sm font-bold text-ink transition hover:bg-secondary"
                        >
                          <Phone className="h-4 w-4" />
                          Appeler maintenant
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </a>
                      </div>
                    ) : null}
                  </div>
                </div>

                <p className="mt-3 text-center text-[12px] leading-relaxed text-[#68716C]">
                  En demandant l'appel, vous acceptez d'être contacté sur ce numéro uniquement pour
                  cette démonstration.
                </p>
              </form>

              <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
                <span className="inline-flex items-center gap-2 text-sm text-[#3E4B44]">
                  <Check className="h-[18px] w-[18px]" />
                  Démo gratuite avant inscription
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

              <div className="pt-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#56635C] sm:text-xs">Connecté à</span>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                  {partners.map((partner) => (
                    <div key={partner.name} className="flex min-w-0 items-center justify-center gap-2 rounded-xl border border-border bg-card px-2 py-2.5 sm:px-3">
                      <img src={partner.logo} alt={partner.name + " logo"} loading="lazy" className="h-5 w-5 shrink-0 object-contain sm:h-6 sm:w-6" />
                      <span className="min-w-0 truncate text-[11px] font-semibold text-foreground sm:text-sm">{partner.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="w-full min-w-0 flex-none rounded-[24px] border border-border bg-card p-4 shadow-[0_20px_50px_rgba(20,32,27,0.08)] sm:rounded-[32px] sm:p-7 sm:shadow-[0_30px_80px_rgba(20,32,27,0.10)] lg:w-[520px]">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="font-display text-2xl font-bold">
                    {calling
                      ? "Connexion à la ligne…"
                      : callDispatched
                        ? "Votre appel a été lancé"
                        : callPending
                          ? "Préparation de votre appel"
                          : "Exemple de conversation"}
                  </span>
                  <span className="text-[15px] text-[#56635C]">
                    {callDispatched
                      ? "AlloClient compose maintenant votre numéro"
                      : callPending
                        ? "La demande est enregistrée, mais l'appel n'est pas encore confirmé"
                        : "Découvrez comment l'agent répond à vos clients"}
                  </span>
                </div>
                <Badge variant={callDispatched ? "success" : "secondary"} className="gap-2">
                  {calling || callPending ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span
                      className={`h-2 w-2 rounded-full ${callDispatched ? "live-dot bg-[#5E9A00]" : "bg-muted-foreground/50"}`}
                    />
                  )}
                  {calling
                    ? "Envoi"
                    : callPending
                      ? "En attente"
                      : callDispatched
                        ? "Lancé"
                        : "Aperçu"}
                </Badge>
              </div>

              <div
                className="mt-[18px] flex h-14 items-center justify-between overflow-hidden rounded-[18px] bg-ink px-3 sm:h-16 sm:px-5"
                aria-hidden="true"
              >
                {HERO_WAVEFORM.map((height, index) => (
                  <div
                    key={index}
                    className="waveform-bar w-1 rounded-full bg-accent sm:w-1.5"
                    style={{
                      height: `${height}px`,
                      animationDelay: `-${(index * 0.14).toFixed(2)}s`,
                    }}
                  />
                ))}
              </div>

              <div className="mt-[18px] flex flex-col gap-3">
                <div className="max-w-[88%] self-start rounded-tl-md rounded-[20px] bg-[#F3F1E8] px-[18px] py-3.5 text-base leading-relaxed">
                  Bonjour, vous êtes bien chez votre entreprise. Comment puis-je vous aider ?
                </div>
                <div className="max-w-[88%] self-end rounded-tr-md rounded-[20px] bg-ink px-[18px] py-3.5 text-base leading-relaxed text-ink-foreground">
                  Je voudrais prendre rendez-vous pour une prestation.
                </div>
                <div className="max-w-[88%] self-start rounded-tl-md rounded-[20px] bg-[#F3F1E8] px-[18px] py-3.5 text-base leading-relaxed">
                  Bien sûr. Dites-moi simplement le type de prestation qui vous intéresse et je vais
                  regarder la prochaine étape avec vous.
                </div>
              </div>

              <div className="mt-[18px] grid grid-cols-1 gap-2 min-[380px]:grid-cols-3 sm:gap-3">
                {[
                  ["24/7", "prise d'appel"],
                  ["1 espace", "historique centralisé"],
                  ["1 agent", "adapté à votre activité"],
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

        <section className="bg-ink py-14 text-ink-foreground sm:py-20 lg:py-24">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-6 sm:px-10 lg:px-20">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="max-w-[860px]">
                <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-accent">
                  Pourquoi choisir AlloClient ?
                </span>
                <h2 className="mt-4 font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
                  Vos appels continuent. Vos charges n'ont pas besoin d'augmenter au même rythme.
                </h2>
              </div>
              <div className="max-w-[440px]">
                <p className="text-lg leading-relaxed text-ink-foreground/70">
                  Réduisez les appels manqués et les interruptions de votre équipe sans créer immédiatement un poste uniquement pour décrocher.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button asChild className="bg-accent text-ink hover:bg-accent/90">
                    <a href="#test-ia">Tester maintenant</a>
                  </Button>
                  <Button asChild variant="outline" className="border-ink-foreground/30 bg-transparent text-ink-foreground hover:bg-ink-foreground/10">
                    <a href="#tarifs">Voir les tarifs</a>
                  </Button>
                </div>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {whyAlloClient.map(({ title, description, icon: Icon }) => (
                <article key={title} className="rounded-3xl border border-ink-foreground/15 bg-ink-foreground/[0.04] p-6">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-ink">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-bold">{title}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-ink-foreground/70">{description}</p>
                </article>
              ))}
            </div>
            <div className="rounded-3xl border border-accent/30 bg-accent/10 p-6 sm:flex sm:items-center sm:justify-between sm:gap-8">
              <div>
                <p className="font-display text-2xl font-bold">Un appel manqué peut être une opportunité perdue.</p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-foreground/65">
                  AlloClient commence à 19,99 € par mois avec réception IA sans quota d'appels entrants et sans appels sortants en Essentiel. Le Pro à 39,99 € inclut 30 minutes d'appels sortants vers les mobiles français. Le Volume à 69,99 € propose des appels sortants illimités vers les mobiles français, avec une ligne téléphonique adaptée compatible en option et sous réserve des conditions opérateur.
                </p>
              </div>
              <Button asChild size="lg" className="mt-5 shrink-0 bg-accent text-ink hover:bg-accent/90 sm:mt-0">
                <a href="#test-ia">Faire le test gratuit</a>
              </Button>
            </div>
            <p className="text-sm text-ink-foreground/55">
              AlloClient complète votre organisation : il ne remplace pas les décisions, l'expertise ou les situations qui nécessitent un collaborateur.
            </p>
          </div>
        </section>

        <ProductShowcase />

        <section className="bg-card py-14 sm:py-20 lg:py-24">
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

        <section id="capacites" className="scroll-mt-24 bg-background py-14 sm:py-20 lg:py-24">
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

        <section id="secteurs" className="scroll-mt-24 bg-card py-14 sm:py-20 lg:py-24">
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

        <section className="bg-background py-14 sm:py-20 lg:py-24">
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

        <section id="faq" className="scroll-mt-24 bg-background py-14 sm:py-20 lg:py-24">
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

        <section className="bg-accent py-14 text-ink sm:py-20 lg:py-24">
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
              Le standard téléphonique IA relié aux données que votre entreprise autorise.
            </p>
          </div>
          <nav className="grid grid-cols-2 gap-8 text-sm text-ink-foreground/85 sm:flex sm:gap-16 sm:text-base">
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
