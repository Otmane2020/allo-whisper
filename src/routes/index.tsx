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
      { title: "Standard IA autonome pour boutiques & e-commerce | AlloClient" },
      { name: "description", content: "Automatisez vos appels clients : suivi de commandes, actions autorisées et comptes rendus. AlloClient gère les demandes éligibles et vous transmet les exceptions." },
      { property: "og:title", content: "Standard IA autonome pour boutiques & e-commerce | AlloClient" },
      { property: "og:description", content: "Votre IA gère les appels. Vous recevez les résultats. Actions selon les intégrations activées et les autorisations, comptes rendus et exceptions humaines." },
      { property: "og:url", content: "https://alloclient.fr/" },
      { name: "keywords", content: "standard téléphonique IA autonome, service client téléphonique IA, boutique physique, e-commerce, suivi de commande, automatisation appels, compte rendu appel, rendez-vous" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Votre IA gère les appels. Vous recevez les résultats. | AlloClient" },
      { name: "twitter:description", content: "Service client téléphonique IA autonome pour boutiques et e-commerce : demandes éligibles, actions autorisées, comptes rendus et exceptions humaines." },
    ],
    links: [{ rel: "canonical", href: "https://alloclient.fr/" }],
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

// Homepage copy stays separate from the simulated customer workspace.
const whyAlloClient = [
  { title: "Évitez un recrutement dédié au téléphone", description: "Confiez les appels courants à l'IA plutôt que de créer un poste uniquement pour les gérer. Le besoin humain dépend de votre activité et des exceptions.", icon: Headphones },
  { title: "Des demandes prises en charge de bout en bout", description: "De l'identification du besoin à sa résolution, l'agent gère les demandes éligibles selon vos règles, sans vous faire reprendre chaque échange.", icon: Workflow },
  { title: "Des actions, pas seulement des réponses", description: "Suivi de commande, rendez-vous, demande de rappel ou ticket SAV : uniquement selon les intégrations activées et les autorisations.", icon: Check },
  { title: "Les résultats et les exceptions, au même endroit", description: "Retrouvez le compte rendu, les actions réalisées et la suite à donner. Vous gardez la main sur les décisions sensibles, sans refaire le suivi de chaque appel.", icon: ShieldCheck },
];

const capabilities = [
  { id: "identify", title: "Identifie la demande et le client", description: "L'agent qualifie le besoin et vérifie les informations nécessaires avant de communiquer des données de commande." },
  { id: "order", title: "Consulte le suivi de commande", description: "Il retrouve le statut disponible dans la boutique connectée, selon les accès autorisés, sans inventer de date de livraison." },
  { id: "catalog", title: "Répond pour votre boutique", description: "Horaires, services et catalogue synchronisé : il s'appuie sur vos informations. Une disponibilité non vérifiable n'est jamais annoncée comme certaine." },
  { id: "actions", title: "Exécute les actions accessibles", description: "Rendez-vous, rappel ou ouverture de ticket SAV lorsque la fonction est connectée et autorisée. Sinon, la demande est transmise sans fausse confirmation." },
  { id: "report", title: "Rend compte de l'appel", description: "Un récapitulatif exploitable distingue ce qui a été fait, les informations transmises et les actions qui restent à réaliser." },
  { id: "exceptions", title: "Vous remonte les exceptions", description: "Réclamation sensible, décision commerciale ou donnée manquante : l'agent transmet le contexte à un humain, qui valide la suite." },
];

const sectors = [
  { id: "boutique", name: "Boutique physique", typicalCall: "« Avez-vous ce modèle en magasin ? »", detail: "L'agent donne les horaires et consulte le catalogue lorsque synchronisé. Il vérifie la disponibilité si la donnée existe, enregistre une réservation si l'action est accessible, sinon transmet la demande ou un rappel, puis rend compte." },
  { id: "ecommerce", name: "E-commerce", typicalCall: "« Où en est ma commande ? »", detail: "Après identification du client, l'agent consulte le suivi autorisé, qualifie le besoin SAV et crée un ticket ou un rendez-vous lorsque connecté. Le récapitulatif sépare les actions réalisées des suites à valider." },
];

const resultExamples = [
  { id: "boutique", title: "Une demande boutique suivie", detail: "Horaires communiqués, référence catalogue retrouvée. La disponibilité n'est pas synchronisée : une demande de vérification est transmise au magasin.", next: "À faire : confirmer la disponibilité au client." },
  { id: "commande", title: "Un suivi e-commerce expliqué", detail: "Client identifié et statut de commande consulté dans l'intégration autorisée. Les informations de suivi disponibles ont été expliquées pendant l'appel.", next: "Réalisé : informations de suivi transmises." },
  { id: "sav", title: "Une exception SAV qualifiée", detail: "La réclamation et les informations utiles sont récapitulées. Un ticket est créé si l'intégration le permet ; une décision de remboursement n'est jamais prise par l'IA.", next: "À valider : la réponse commerciale par un humain." },
];

const faq = [
  { id: "autonomie", question: "AlloClient gère-t-il les appels sans moi ?", answer: "Il prend en charge de bout en bout les demandes éligibles selon vos règles, les intégrations activées et les autorisations. Vous recevez un compte rendu et les suites requises. Les exceptions et décisions sensibles restent humaines : tous les dossiers ne peuvent pas être automatisés." },
  { id: "commande", question: "Comment l'IA retrouve-t-elle une commande ?", answer: "Elle recueille la référence et vérifie les informations nécessaires pour identifier le client avant de consulter la boutique connectée. Elle ne communique que les données accessibles et ne promet pas un suivi absent de la source." },
  { id: "actions", question: "Quelles actions peut-elle réellement effectuer ?", answer: "Selon les intégrations activées et les autorisations : consulter un suivi, prendre un rendez-vous, enregistrer une demande de rappel, ouvrir un ticket SAV ou transmettre des informations. Un connecteur affiché ne signifie pas que toutes ses actions sont actives. Une action n'est présentée comme réalisée qu'après confirmation de l'outil." },
  { id: "limites", question: "Peut-elle rembourser ou modifier une commande ?", answer: "Non. AlloClient ne promet ni remboursement, ni annulation, ni modification directe de commande. L'agent recueille la demande et transmet le contexte à un humain pour validation et traitement." },
  { id: "numero", question: "Faut-il changer de numéro de téléphone ?", answer: "Vous pouvez utiliser une ligne compatible ou rediriger votre numéro actuel selon les possibilités de votre opérateur. La ligne téléphonique est proposée en option et facturée séparément. Les conditions de mise en service dépendent de votre configuration." },
  { id: "installation", question: "Comment commencer ?", answer: "Testez la démo téléphonique, préparez l'agent avec vos informations, puis vérifiez ses réponses et les actions autorisées avant activation. Les connexions disponibles et vos règles déterminent ce qu'il pourra gérer en autonomie." },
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
                Votre IA gère les appels.{" "}
                <span className="rounded-2xl bg-accent px-3.5 py-0.5 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
                  Vous recevez les résultats.
                </span>
              </h1>

              <p className="max-w-[660px] text-base leading-relaxed text-[#3E4B44] sm:text-xl">
                <strong className="block font-semibold text-foreground">Standard téléphonique IA autonome pour boutiques et e-commerce</strong>
                AlloClient prend en charge les demandes éligibles, réalise les actions autorisées et vous remet un compte rendu exploitable. Évitez un recrutement dédié au téléphone : vous vous concentrez sur les exceptions et les décisions sensibles.
              </p>

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-ink sm:text-base">
                <span>✓ Réception IA sans quota d'appels entrants</span>
                <span>✓ Dès 19,99 €/mois · options d'appels sortants selon le forfait</span>
                <span>✓ Recharge automatique optionnelle · sans engagement</span>
              </div>

              <p className="max-w-[620px] text-sm leading-relaxed text-[#56635C] sm:text-base">
                Selon les intégrations activées et les autorisations. Testez la conversation sur votre propre téléphone avant de configurer votre agent.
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
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#56635C] sm:text-xs">Connexions selon configuration</span>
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
                        : "Exemple illustratif, selon les connexions autorisées"}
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
                  Où en est ma commande ?
                </div>
                <div className="max-w-[88%] self-start rounded-tl-md rounded-[20px] bg-[#F3F1E8] px-[18px] py-3.5 text-base leading-relaxed">
                  Quelle est votre référence de commande ? Je vais vérifier votre identité avant de consulter le suivi disponible.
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
                  Votre service client avance. Sans vous confier chaque appel.
                </h2>
              </div>
              <div className="max-w-[440px]">
                <p className="text-lg leading-relaxed text-ink-foreground/70">
                  Ne vous contentez plus de décrocher : faites traiter les demandes courantes, exécuter les actions accessibles et remonter uniquement ce qui nécessite votre décision.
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
                <p className="font-display text-2xl font-bold">Le téléphone n'a plus à dicter votre journée.</p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-foreground/65">
                  AlloClient commence à 19,99 € par mois avec réception IA sans quota d'appels entrants et sans appels sortants en Essentiel. Le Pro à 39,99 € inclut 30 minutes d'appels sortants vers les mobiles français. Le Volume à 69,99 € propose des appels sortants illimités vers les mobiles français, avec une ligne téléphonique compatible en option et sous réserve des conditions opérateur.
                </p>
              </div>
              <Button asChild size="lg" className="mt-5 shrink-0 bg-accent text-ink hover:bg-accent/90 sm:mt-0">
                <a href="#test-ia">Faire le test gratuit</a>
              </Button>
            </div>
            <p className="text-sm text-ink-foreground/55">
              Autonome sur les demandes éligibles, AlloClient remonte les exceptions avec leur contexte. Un humain valide les demandes sensibles ; l'IA ne traite pas tous les dossiers et ne remplace pas toute votre équipe.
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
                  De la demande aux{" "}
                  <span className="rounded-2xl bg-accent px-3 py-0.5">
                    actions et au compte rendu
                  </span>
                </h2>
              </div>
              <p className="max-w-[420px] text-lg leading-relaxed text-[#56635C]">
                Il consulte les données autorisées et agit selon les intégrations activées et les autorisations. Une action indisponible reste une demande à traiter, jamais une promesse d'exécution.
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
                  En boutique comme en ligne,{" "}
                  <span className="rounded-2xl bg-accent px-3 py-0.5">des demandes qui avancent</span>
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
                  <div className="flex w-full flex-col gap-1.5 sm:w-2/5 sm:shrink-0">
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
                Ce qui est fait. Ce qui reste à décider.
              </h2>
              <p className="mt-3 text-lg text-[#56635C]">
                Exemples illustratifs de comptes rendus, et non témoignages clients ou résultats réels. Les actions dépendent de votre configuration.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {resultExamples.map((item) => (
                <figure key={item.id} className="rounded-3xl border border-border bg-card p-7">
                  <h3 className="font-display text-xl font-bold">{item.title}</h3>
                  <p className="mt-4 text-[15px] leading-relaxed">{item.detail}</p>
                  <figcaption className="mt-4 border-t border-border pt-4 text-xs text-[#56635C]">
                    {item.next}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="mission" className="scroll-mt-24 bg-ink py-14 text-ink-foreground sm:py-20 lg:py-24" aria-labelledby="mission-title">
          <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-20">
            <p className="font-mono text-sm uppercase text-accent">Notre mission</p>
            <h2 id="mission-title" className="mt-4 max-w-4xl font-display text-4xl font-bold leading-tight sm:text-5xl">
              Vous gérez votre activité. AlloClient gère vos appels.
            </h2>
            <p className="mt-6 max-w-3xl text-lg leading-relaxed text-ink-foreground/75">
              Libérer les commerçants de la charge opérationnelle du téléphone : éviter un recrutement uniquement pour les appels et supprimer le suivi manuel des demandes éligibles. Pas seulement répondre : agir, rendre compte et signaler ce qui demande une décision.
            </p>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                ["Il répond", "Il accueille le client, identifie sa demande et recueille les informations nécessaires."],
                ["Il agit", "Il consulte les données autorisées et exécute les actions accessibles selon les intégrations activées et les autorisations."],
                ["Il rend compte", "Vous retrouvez le résumé, les actions réalisées et celles encore requises, sans reconstituer chaque échange."],
              ].map(([title, detail], index) => (
                <li key={title} className="border-t border-ink-foreground/20 pt-5">
                  <h3 className="flex items-center gap-3 font-display text-2xl font-bold">
                    <span>{index + 1}. {title}</span>
                    {index < 2 ? <ArrowRight className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" /> : null}
                  </h3>
                  <p className="mt-3 leading-relaxed text-ink-foreground/75">{detail}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10 border-l-4 border-accent pl-5">
              <p className="text-sm font-semibold text-accent">Exemple de bilan illustratif — ce ne sont pas des données réelles</p>
              <p className="mt-3 max-w-4xl font-display text-2xl font-bold leading-relaxed">18 appels traités, 12 demandes résolues, 3 tickets créés, 2 rappels programmés, 1 décision requise.</p>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-foreground/70">Ce scénario suppose les fonctions correspondantes activées. Un humain valide les demandes sensibles. Ni remboursement ni modification de commande ne sont promis ; les dossiers non éligibles sont remontés avec leur contexte.</p>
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
                Reprenez la main sur votre activité
              </span>
              <h2 className="max-w-[1000px] font-display text-4xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl">
                Confiez les appels courants à l'IA. Gardez les décisions qui comptent.
              </h2>
            </div>
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <p className="max-w-[620px] text-lg leading-relaxed text-[#33420A]">
                Préparez votre agent, activez les intégrations utiles et définissez ses autorisations. AlloClient gère les demandes éligibles et vous rend compte ; vous validez les exceptions sensibles.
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
              Le service client téléphonique IA autonome des boutiques et e-commerces : demandes éligibles, actions autorisées et comptes rendus exploitables.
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
