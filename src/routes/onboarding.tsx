import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CreditCard,
  Globe,
  Loader2,
  Store,
  WandSparkles,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/logo-mark";
import { Textarea } from "@/components/ui/textarea";
import { useAgentConfig } from "@/hooks/use-agent-config";
import { useAuth } from "@/hooks/use-auth";
import {
  createDefaultAgentConfig,
  formatEuro,
  intentTemplates,
  plans,
} from "@/lib/demo-data";
import { createCheckoutSession, verifyCheckoutSession } from "@/lib/billing.functions";
import {
  type SiteProfile,
  analyzeWebsite,
  cleanCompanyName,
  professionalGreeting,
  getOnboardingProgress,
  saveOnboardingProgress,
} from "@/lib/onboarding.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => ({
    ...(typeof search["session_id"] === "string"
      ? { session_id: search["session_id"] }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "Mise en place — AlloClient" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OnboardingPage,
});
type Step = "boutique" | "analyse" | "lea" | "forfait" | "paiement";
const onboardingSteps: Array<{ label: string; icon: LucideIcon }> = [
  { label: "Ma boutique", icon: Store },
  { label: "Ma conseillère", icon: WandSparkles },
  { label: "Mon forfait", icon: WalletCards },
  { label: "Paiement", icon: CreditCard },
];

function checkoutSessionIdFromClientSecret(clientSecret: string): string | null {
  const marker = "_secret_";
  const index = clientSecret.indexOf(marker);
  if (index <= 0) return null;
  const sessionId = clientSecret.slice(0, index);
  return /^cs_[A-Za-z0-9_]+$/.test(sessionId) ? sessionId : null;
}

function professionalGreetingForClient(profile: SiteProfile, agentName: string) {
  return professionalGreeting(
    profile.companyName,
    agentName,
    `${profile.sector} ${profile.tagline}`,
  );
}

function normalizeOnboardingProfile(profile: SiteProfile): SiteProfile {
  let host = "";
  try {
    host = new URL(profile.url).hostname;
  } catch {
    // An older profile may not have a website URL.
  }
  const companyName = cleanCompanyName(profile.companyName, host);
  const olderMarketplace = /annonces?.{0,40}meubles?.{0,40}occasion|vente et achat de meubles d'occasion/i.test(profile.companyName);
  const sector = olderMarketplace && profile.sector === "Commerce en ligne"
    ? "Annonces de meubles d'occasion"
    : profile.sector;
  const context = `${sector} ${profile.tagline} ${profile.companyName}`;
  const previousGreeting = profile.greeting.trim();
  // Recover old onboarding records where an entire SEO title was spoken aloud.
  const wasSeoGreeting =
    companyName !== profile.companyName &&
    previousGreeting.includes(profile.companyName);
  const wasOldTemplate =
    /^Bonjour, vous êtes bien chez .+?(?:\. (?:.+?) à votre écoute\.)? Comment puis-je vous aider \?$/i.test(previousGreeting);
  const faviconUrl = profile.faviconUrl || (profile.url
    ? (() => {
        try { return new URL("/favicon.ico", profile.url).href; } catch { return ""; }
      })()
    : "");
  return {
    ...profile,
    companyName,
    sector,
    faviconUrl,
    greeting: !profile.customGreeting && (!previousGreeting || wasSeoGreeting || wasOldTemplate)
      ? professionalGreeting(companyName, profile.agentName, context)
      : previousGreeting,
  };
}

function ShopFavicon({ url, companyName }: { url?: string; companyName: string }) {
  const [currentUrl, setCurrentUrl] = useState(url || "");
  useEffect(() => setCurrentUrl(url || ""), [url]);
  const [fallback, setFallback] = useState(false);
  useEffect(() => setFallback(false), [url]);
  return (
    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border bg-background">
      {currentUrl && !fallback ? (
        <img
          src={currentUrl}
          alt={`Favicon de ${companyName}`}
          className="h-9 w-9 object-contain"
          referrerPolicy="no-referrer"
          onError={() => {
            try {
              const domain = new URL(url || "").hostname;
              if (currentUrl.includes("google.com/s2/favicons")) {
                setFallback(true);
              } else {
                setCurrentUrl(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);
              }
            } catch {
              setFallback(true);
            }
          }}
        />
      ) : (
        <Store className="h-6 w-6 text-primary" />
      )}
    </span>
  );
}

function OnboardingPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !session) {
      void navigate({ to: "/auth", search: { next: "/onboarding" }, replace: true });
    }
  }, [loading, session, navigate]);

  // Never mount authenticated server functions (or the agent settings hook)
  // until Supabase has restored a real session after sign-up/refresh.
  if (loading || !session) {
    return (
      <div className="grid min-h-screen place-items-center bg-secondary/30">
        <div className="text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">
            {loading ? "Vérification de votre session…" : "Redirection vers la connexion…"}
          </p>
        </div>
      </div>
    );
  }

  return <AuthenticatedOnboardingPage />;
}

function AuthenticatedOnboardingPage() {
  const navigate = useNavigate();
  const { session_id: returnedSessionId } = Route.useSearch();
  const queryClient = useQueryClient();
  const { replace } = useAgentConfig();
  const analyze = useServerFn(analyzeWebsite);
  const loadProgress = useServerFn(getOnboardingProgress);
  const persistProgress = useServerFn(saveOnboardingProgress);
  const createCheckout = useServerFn(createCheckoutSession);
  const verifyCheckout = useServerFn(verifyCheckoutSession);
  const [step, setStep] = useState<Step>("boutique");
  const [url, setUrl] = useState("");
  const [noSite, setNoSite] = useState(false);
  const [manualCompany, setManualCompany] = useState("");
  const [manualActivity, setManualActivity] = useState("");
  const [profile, setProfile] = useState<SiteProfile | null>(null);
  const [progress, setProgress] = useState("");
  const [plan, setPlan] = useState<"essentiel" | "boutique" | "volume">("boutique");
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [clientSecret, setClientSecret] = useState("");
  const [publishableKey, setPublishableKey] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [paymentAttempt, setPaymentAttempt] = useState(0);
  const [verifyingPayment, setVerifyingPayment] = useState(Boolean(returnedSessionId));
  const paymentStarted = useRef(false);
  const verifiedSession = useRef<string | null>(null);

  const stripePromise = useMemo<Promise<Stripe | null> | null>(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    [publishableKey],
  );

  useEffect(() => {
    let live = true;
    void loadProgress()
      .then((saved) => {
        if (!live) return;
        setUrl(saved.siteUrl);
        setProfile(saved.siteProfile ? normalizeOnboardingProfile(saved.siteProfile) : null);
        setPlan(saved.selectedPlan);
        setYearly(saved.billingInterval === "yearly");

        if (saved.stage === "paiement") {
          setStep("paiement");
          return;
        }
        if (saved.stage === "ligne") {
          void navigate({
            to: "/dashboard/telephone",
            search: { activation: "1" },
            replace: true,
          });
          return;
        }
        if (saved.stage === "completed") {
          void navigate({ to: "/dashboard", replace: true });
          return;
        }

        if (saved.stage === "lea" && saved.siteProfile) setStep("lea");
        else if (saved.stage === "forfait") setStep("forfait");
        else setStep("boutique");
      })
      .catch(() => {
        const storedSite = window.sessionStorage.getItem("alloclient:onboarding-site");
        if (live && storedSite) setUrl(storedSite);
      })
      .finally(() => {
        if (live) setRestoring(false);
      });

    return () => {
      live = false;
    };
  }, [loadProgress, navigate]);

  const analyzeShop = async () => {
    if (url.trim().length < 3) {
      toast.error("Indiquez l'adresse de votre boutique.");
      return;
    }
    setStep("analyse");
    const messages = [
      "Ouverture de votre boutique…",
      "Lecture des produits et informations…",
      "Préparation des réponses de votre agent…",
    ] as const;
    let index = 0;
    setProgress(messages[0]);
    const timer = window.setInterval(
      () => setProgress(messages[Math.min(++index, messages.length - 1)] ?? messages[2]),
      1300,
    );
    try {
      const result = await analyze({ data: { url } });
      if (!result.ok || !result.profile) {
        toast.error(result.message || "Analyse impossible.");
        return setStep("boutique");
      }
      setProfile(normalizeOnboardingProfile(result.profile));
      const saved = await persistProgress({
        data: {
          stage: "lea",
          siteUrl: result.profile.url || url,
          siteProfile: result.profile,
          selectedPlan: plan,
          billingInterval: yearly ? "yearly" : "monthly",
        },
      });
      if (!saved.ok) {
        toast.error(saved.message);
        if ("sessionExpired" in saved && saved.sessionExpired) {
          const { supabase } = await import("@/integrations/supabase/client");
          await supabase.auth.signOut();
          void navigate({ to: "/auth", search: { next: "/onboarding" }, replace: true });
          return;
        }
        return setStep("boutique");
      }
      window.sessionStorage.removeItem("alloclient:onboarding-site");
      setStep("lea");
    } catch {
      toast.error("Analyse impossible pour le moment.");
      setStep("boutique");
    } finally {
      window.clearInterval(timer);
    }
  };

  // Recovered from the Lovable backup: setup without requiring a website.
  // The agent name stays empty; the customer chooses it in step 2.
  const continueManually = async () => {
    const company = manualCompany.trim();
    const activity = manualActivity.trim();
    if (company.length < 2) {
      toast.error("Indiquez le nom de votre entreprise.");
      return;
    }
    const manualProfile: SiteProfile = {
      url: "",
      companyName: company,
      agentName: "",
      sector: activity || "Activité à préciser",
      tagline: activity,
      greeting: professionalGreeting(company, "", activity),
      returnPolicy: "",
      phone: "",
      email: "",
      capabilities: [
        "Répondre aux questions fréquentes",
        "Prendre les messages et demandes de rappel",
        "Orienter les clients vers un conseiller",
      ],
      intents: [],
      knowledge: activity
        ? [{ question: "Que proposez-vous ?", answer: activity }]
        : [],
    };

    setBusy(true);
    try {
      const saved = await persistProgress({
        data: {
          stage: "lea",
          siteUrl: "",
          siteProfile: manualProfile,
          selectedPlan: plan,
          billingInterval: yearly ? "yearly" : "monthly",
        },
      });
      if (!saved.ok) {
        toast.error(saved.message);
        if ("sessionExpired" in saved && saved.sessionExpired) {
          const { supabase } = await import("@/integrations/supabase/client");
          await supabase.auth.signOut();
          void navigate({ to: "/auth", search: { next: "/onboarding" }, replace: true });
        }
        return;
      }
      window.sessionStorage.removeItem("alloclient:onboarding-site");
      setProfile(manualProfile);
      setStep("lea");
    } catch {
      toast.error("Impossible d'enregistrer votre entreprise. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  const saveAgent = async () => {
    if (!profile) return;
    const base = createDefaultAgentConfig();
    await replace({
      ...base,
      agentName: profile.agentName,
      companyName: profile.companyName,
      greeting: profile.greeting,
      ...(profile.faviconUrl ? { brandFaviconUrl: profile.faviconUrl } : {}),
      returnPolicy: profile.returnPolicy,
      knowledge: profile.knowledge.length
        ? profile.knowledge.map((entry, i) => ({ id: `k-onb-${i}`, ...entry }))
        : base.knowledge,
      intents: profile.intents.length
        ? profile.intents.map((intent, i) => ({
            id: `int-onb-${i}`,
            kind: "personnalise" as const,
            enabled: true,
            ...intent,
          }))
        : intentTemplates.map((intent) => ({ ...intent, keywords: [...intent.keywords] })),
    });
  };

  const continueToPlan = async () => {
    if (!profile) return;
    const chosenName = profile.agentName.trim();
    if (!chosenName) {
      toast.error("Choisissez librement le prénom de votre agent.");
      return;
    }
    const normalizedProfile = {
      ...normalizeOnboardingProfile(profile),
      agentName: chosenName,
      // Never overwrite an edited welcome message when advancing to payment.
      greeting: profile.greeting.trim() ||
        professionalGreetingForClient(profile, chosenName),
    };
    setProfile(normalizedProfile);
    setBusy(true);
    try {
      const saved = await persistProgress({
        data: {
          stage: "forfait",
          siteUrl: profile.url || url,
          siteProfile: normalizedProfile,
          selectedPlan: plan,
          billingInterval: yearly ? "yearly" : "monthly",
        },
      });
      if (!saved.ok) throw new Error(saved.message);
      setStep("forfait");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer votre progression.");
    } finally {
      setBusy(false);
    }
  };

  const finishPayment = async (sessionId: string) => {
    if (verifiedSession.current === sessionId) return;
    verifiedSession.current = sessionId;
    setVerifyingPayment(true);
    setPaymentError("");
    try {
      const result = await verifyCheckout({ data: { sessionId } });
      if (!result.ok) {
        verifiedSession.current = null;
        setPaymentError(result.message);
        toast.error(result.message);
        return;
      }
      if (!result.paid) {
        verifiedSession.current = null;
        setPaymentError(result.message || "Le paiement est encore en cours de confirmation.");
        toast.info(result.message || "Paiement en cours de confirmation.");
        return;
      }

      const saved = await persistProgress({
        data: {
          stage: "ligne",
          selectedPlan: plan,
          billingInterval: yearly ? "yearly" : "monthly",
        },
      });
      if (!saved.ok) {
        console.error("[onboarding] paiement confirmé mais progression non enregistrée");
      }

      await queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      await queryClient.invalidateQueries({ queryKey: ["line-activation-state"] });
      toast.success(
        result.free
          ? "Offre 100 % appliquée : 0 € à payer. Choisissez maintenant votre ligne."
          : "Paiement confirmé. Choisissez maintenant votre ligne.",
      );
      void navigate({
        to: "/dashboard/telephone",
        search: { activation: "1" },
        replace: true,
      });
    } catch {
      verifiedSession.current = null;
      setPaymentError("Le paiement a été reçu, mais sa vérification n'a pas abouti. Réessayez.");
      toast.error("Impossible de vérifier le paiement.");
    } finally {
      setVerifyingPayment(false);
    }
  };

  const openPayment = async () => {
    setBusy(true);
    try {
      await saveAgent();
      const saved = await persistProgress({
        data: {
          stage: "paiement",
          siteUrl: profile?.url || url || null,
          siteProfile: profile,
          selectedPlan: plan,
          billingInterval: yearly ? "yearly" : "monthly",
        },
      });
      if (!saved.ok) throw new Error(saved.message);

      setPaymentError("");
      setClientSecret("");
      setPublishableKey("");
      paymentStarted.current = false;
      setStep("paiement");
    } catch {
      toast.error("Impossible de préparer le paiement.");
    } finally {
      setBusy(false);
    }
  };

  const discovery = async () => {
    setBusy(true);
    try {
      await saveAgent();
      const saved = await persistProgress({
        data: {
          stage: "forfait",
          siteUrl: profile?.url || url || null,
          siteProfile: profile,
          selectedPlan: plan,
          billingInterval: yearly ? "yearly" : "monthly",
        },
      });
      if (!saved.ok) throw new Error(saved.message);
      toast.success("Votre progression est enregistrée. Vous pourrez reprendre ici plus tard.");
      void navigate({ to: "/dashboard" });
    } catch {
      toast.error("Impossible d'enregistrer votre agent.");
    } finally {
      setBusy(false);
    }
  };
  // Préparation du checkout embarqué uniquement lorsque l'étape Paiement est affichée.
  useEffect(() => {
    if (
      restoring ||
      step !== "paiement" ||
      returnedSessionId ||
      clientSecret ||
      paymentStarted.current
    ) {
      return;
    }

    paymentStarted.current = true;
    setPaymentError("");
    void (async () => {
      try {
        const result = await createCheckout({
          data: {
            plan,
            billing: yearly ? "yearly" : "monthly",
          },
        });
        if (!result.ok || !result.clientSecret || !result.publishableKey) {
          paymentStarted.current = false;
          setPaymentError(result.message || "Le paiement sécurisé n'a pas pu être préparé.");
          return;
        }
        setClientSecret(result.clientSecret);
        setPublishableKey(result.publishableKey);
      } catch {
        paymentStarted.current = false;
        setPaymentError("Le paiement sécurisé n'a pas pu être préparé.");
      }
    })();
  }, [
    restoring,
    step,
    returnedSessionId,
    clientSecret,
    createCheckout,
    plan,
    yearly,
    paymentAttempt,
  ]);

  useEffect(() => {
    if (restoring || !returnedSessionId) return;
    setStep("paiement");
    void finishPayment(returnedSessionId);
  }, [restoring, returnedSessionId]);

  const completeEmbeddedPayment = async () => {
    const sessionId = checkoutSessionIdFromClientSecret(clientSecret);
    if (!sessionId) {
      setPaymentError("Paiement terminé. Impossible de vérifier automatiquement la session.");
      return;
    }
    await finishPayment(sessionId);
  };

  const rememberPlan = (
    nextPlan: "essentiel" | "boutique" | "volume",
  ) => {
    setPlan(nextPlan);
    void persistProgress({
      data: {
        stage: "forfait",
        selectedPlan: nextPlan,
        billingInterval: yearly ? "yearly" : "monthly",
      },
    });
  };

  const rememberBilling = (nextYearly: boolean) => {
    setYearly(nextYearly);
    void persistProgress({
      data: {
        stage: "forfait",
        selectedPlan: plan,
        billingInterval: nextYearly ? "yearly" : "monthly",
      },
    });
  };

  const visibleStep =
    step === "boutique" || step === "analyse"
      ? 1
      : step === "lea"
        ? 2
        : step === "forfait"
          ? 3
          : 4;

  if (restoring) {
    return (
      <div className="grid min-h-screen place-items-center bg-secondary/30">
        <div className="text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Reprise de votre mise en place…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold">
            <LogoMark className="h-9 w-9" />
            AlloClient
          </Link>
          <span className="text-xs text-muted-foreground">Environ 5 minutes</span>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {onboardingSteps.map(({ label, icon: StepIcon }, index) => (
            <div key={label} className="relative">
              <div
                className={cn(
                  "h-1 rounded-full transition-colors",
                  index + 1 <= visibleStep ? "bg-primary" : "bg-border/80",
                )}
              />
              <div
                className={cn(
                  "mt-3 flex items-center gap-2 text-xs transition-colors",
                  index + 1 === visibleStep
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full border bg-card shadow-sm",
                    index + 1 <= visibleStep && "border-primary/30 bg-primary/10 text-primary",
                    index + 1 === visibleStep && "ring-4 ring-primary/10",
                  )}
                >
                  <StepIcon className="size-3.5" strokeWidth={1.8} />
                </span>
                <span className="hidden sm:block">{label}</span>
              </div>
            </div>
          ))}
        </div>
        {step === "boutique" ? (
          <StepCard
            icon={Store}
            eyebrow="Étape 1 sur 4"
            title="Connectons votre boutique"
            description="Entrez simplement l'adresse de votre site. AlloClient prépare automatiquement les premières réponses de votre agent."
          >
            {noSite ? (
              <form
                className="mt-6 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void continueManually();
                }}
              >
                <label htmlFor="manual-company" className="text-sm font-medium">
                  Nom de votre entreprise
                </label>
                <Input
                  id="manual-company"
                  value={manualCompany}
                  onChange={(event) => setManualCompany(event.target.value)}
                  placeholder="Ex. Boulangerie Dupont"
                  required
                  minLength={2}
                />
                <label htmlFor="manual-activity" className="text-sm font-medium">
                  Votre activité en quelques mots
                </label>
                <Textarea
                  id="manual-activity"
                  value={manualActivity}
                  onChange={(event) => setManualActivity(event.target.value)}
                  placeholder="Ex. Vente de meubles sur mesure avec livraison à domicile"
                  rows={3}
                />
                <Button size="lg" className="w-full" disabled={busy}>
                  {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Créer mon agent <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <button
                  type="button"
                  className="w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => setNoSite(false)}
                >
                  J'ai un site web à analyser
                </button>
              </form>
            ) : (
              <form
                className="mt-6 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void analyzeShop();
                }}
              >
                <label htmlFor="shop-url" className="text-sm font-medium">
                  Adresse de votre boutique
                </label>
                <div className="flex items-center gap-2 rounded-xl border bg-background px-3">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="shop-url"
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    onBlur={() => {
                      if (url.trim()) {
                        void persistProgress({
                          data: {
                            stage: "boutique",
                            siteUrl: url.trim(),
                            selectedPlan: plan,
                            billingInterval: yearly ? "yearly" : "monthly",
                          },
                        });
                      }
                    }}
                    placeholder="https://maboutique.fr"
                    className="border-0 px-0 shadow-none focus-visible:ring-0"
                  />
                </div>
                <Button size="lg" className="w-full">
                  Continuer <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <button
                  type="button"
                  className="w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => setNoSite(true)}
                >
                  Je n'ai pas de site web
                </button>
              </form>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              {noSite
                ? "Vous pourrez compléter les réponses de votre agent plus tard, dans la page Agent."
                : "Aucune modification de votre site. Nous lisons seulement ses pages publiques."}
            </p>
          </StepCard>
        ) : null}
        {step === "analyse" ? (
          <div className="mx-auto mt-8 max-w-2xl rounded-3xl border bg-card p-10 text-center shadow-sm">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-primary" />
            <h1 className="mt-5 font-display text-2xl font-bold">Nous préparons votre agent</h1>
            <p className="mt-2 text-sm text-muted-foreground">{progress}</p>
          </div>
        ) : null}
        {step === "lea" && profile ? (
          <StepCard
            icon={WandSparkles}
            eyebrow="Étape 2 sur 4"
            title="Nommez votre agent"
            description="Choisissez librement son prénom. Aucun nom ne vous est imposé."
          >
            <div className="mt-6 rounded-2xl bg-secondary/50 p-5">
              <div className="flex items-center gap-3">
                <ShopFavicon url={profile.faviconUrl ?? ""} companyName={profile.companyName} />
                <div>
                  <p className="font-semibold">{profile.agentName.trim() || "Nom à choisir"}</p>
                  <p className="text-sm text-muted-foreground">{profile.companyName}</p>
                </div>
                <BadgeCheck className="ml-auto h-5 w-5 shrink-0 text-primary" />
              </div>
              <div className="mt-5 space-y-4">
                <label className="block text-sm font-medium">
                  Prénom de votre choix
                  <Input
                    className="mt-1.5"
                    value={profile.agentName}
                    placeholder="Ex. Camille"
                    required
                    onChange={(event) => {
                      const agentName = event.target.value;
                      setProfile({
                        ...profile,
                        agentName,
                        greeting: profile.customGreeting
                          ? profile.greeting
                          : professionalGreetingForClient(profile, agentName),
                      });
                    }}
                    onBlur={() =>
                      void persistProgress({
                        data: {
                          stage: "lea",
                          siteUrl: profile.url || url || null,
                          siteProfile: profile,
                        },
                      })
                    }
                  />
                </label>
                <label className="block text-sm font-medium">
                  Message d'accueil
                  <Textarea
                    className="mt-1.5"
                    rows={3}
                    value={profile.greeting}
                    onChange={(event) => {
                      setProfile({ ...profile, greeting: event.target.value, customGreeting: true });
                    }}
                    onBlur={() =>
                      void persistProgress({
                        data: {
                          stage: "lea",
                          siteUrl: profile.url || url || null,
                          siteProfile: profile,
                        },
                      })
                    }
                  />
                </label>
              </div>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {profile.capabilities.slice(0, 4).map((capability) => (
                <p
                  key={capability}
                  className="flex items-center gap-2 rounded-xl border p-3 text-sm"
                >
                  <Check className="h-4 w-4 text-primary" />
                  {capability}
                </p>
              ))}
            </div>
            <StepActions
              back={() => {
                setStep("boutique");
                void persistProgress({ data: { stage: "boutique" } });
              }}
              next={() => void continueToPlan()}
              busy={busy}
            />
          </StepCard>
        ) : null}
        {step === "forfait" ? (
          <StepCard
            icon={WalletCards}
            eyebrow="Étape 3 sur 4"
            title="Choisissez votre forfait"
            description="Paiement sécurisé. Dès que le paiement est confirmé, vous terminerez l’activation de votre ligne : nouveau numéro ou raccordement de votre numéro actuel."
          >
            <div className="mt-5 flex justify-center">
              <div className="inline-flex rounded-full border bg-background p-1">
                <button
                  type="button"
                  onClick={() => rememberBilling(false)}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm",
                    !yearly && "bg-primary text-primary-foreground",
                  )}
                >
                  Mensuel
                </button>
                <button
                  type="button"
                  onClick={() => rememberBilling(true)}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm",
                    yearly && "bg-primary text-primary-foreground",
                  )}
                >
                  Annuel · 2 mois offerts
                </button>
              </div>
            </div>
            <div className="mt-5 grid gap-3 lg:grid-cols-3">
              {plans.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => rememberPlan(item.id)}
                  className={cn(
                    "rounded-2xl border bg-background p-5 text-left",
                    plan === item.id && "border-primary ring-2 ring-primary/15",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-display text-lg font-bold">{item.name}</p>
                    {item.id === "boutique" ? <Badge>Recommandé</Badge> : null}
                  </div>
                  <p className="mt-3 font-display text-2xl font-bold">
                    {formatEuro(yearly ? item.yearly / 12 : item.monthly)}
                    <span className="text-xs font-normal text-muted-foreground"> / mois</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="mr-1 line-through">+ {formatEuro(item.setupBase)}</span>
                  <span className="font-semibold text-primary">
                    {item.setup === 0
                      ? "installation offerte (−100 %)"
                      : `+ ${formatEuro(item.setup)} d'installation (−${item.setupDiscountPercent} %)`}
                  </span>
                  </p>
                  <p className="mt-3 text-xs font-medium text-primary">{item.outgoing}</p>
                  <div className="mt-3 space-y-1 rounded-xl bg-secondary/60 p-3 text-xs">
                    <p className="font-semibold">
                      Ligne téléphonique {item.ovh.offer} : +{formatEuro(item.ovh.monthlyExVat)} HT/mois
                    </p>
                    <p className="text-muted-foreground">{formatEuro(item.ovh.monthlyIncVat)} TTC/mois · option distincte du paiement AlloClient</p>
                    <p>{item.ovh.fixedCalling}</p>
                    <p>{item.ovh.mobileCalling}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-5 rounded-2xl border border-primary/20 bg-primary/5 p-4">
              <p className="text-sm font-semibold">La ligne est activée après le paiement</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Vous choisirez ensuite entre un nouveau numéro français (01, 02, 03, 04, 05 ou 09)
                et le raccordement de votre numéro actuel. Aucun test téléphonique ne sera proposé
                tant que cette étape n'est pas terminée.
              </p>
            </div>

            <Button
              size="lg"
              className="mt-6 w-full"
              disabled={busy}
              onClick={() => void openPayment()}
            >
              {busy ? "Préparation…" : "Continuer"}{" "}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void discovery()}
              className="mt-4 w-full text-center text-sm text-muted-foreground hover:underline"
            >
              Continuer en mode découverte, sans payer
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("lea");
                void persistProgress({ data: { stage: "lea", siteProfile: profile } });
              }}
              className="mt-4 inline-flex items-center text-sm text-muted-foreground"
            >
              <ArrowLeft className="mr-1 h-4 w-4" /> Retour
            </button>
          </StepCard>
        ) : null}
        {step === "paiement" ? (
          <section className="mx-auto mt-8 max-w-xl rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <CreditCard className="h-5 w-5" />
              </span>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-primary">
                Étape 4 sur 4
              </p>
              <h1 className="mt-2 font-display text-2xl font-bold">Finaliser votre abonnement</h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Le paiement reste dans votre mise en place AlloClient. Une fois confirmé, vous
                passerez directement au choix de votre ligne.
              </p>
            </div>

            <div className="mx-auto mt-5 flex max-w-md items-center justify-between rounded-2xl bg-secondary/50 px-4 py-3">
              <div>
                <p className="font-semibold">
                  {plans.find((item) => item.id === plan)?.name ?? "Boutique"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {yearly ? "Facturation annuelle" : "Facturation mensuelle"}
                  {plans.find((item) => item.id === plan)?.setup === 0
                    ? <> · <span className="font-semibold text-primary">installation offerte (−100 %)</span></>
                    : <> · +{formatEuro(plans.find((item) => item.id === plan)?.setup ?? 0)} de frais d'installation uniques (−{plans.find((item) => item.id === plan)?.setupDiscountPercent ?? 0} %)</>}
                </p>
              </div>
              <p className="font-display text-lg font-bold">
                {formatEuro(
                  yearly
                    ? (plans.find((item) => item.id === plan)?.yearly ?? 0) / 12
                    : (plans.find((item) => item.id === plan)?.monthly ?? 0),
                )}
                <span className="text-xs font-normal text-muted-foreground"> / mois</span>
              </p>
            </div>

            <div className="mx-auto mt-5 max-w-md">
              <div className="mb-3 rounded-xl border border-dashed bg-secondary/30 px-3 py-2.5 text-center">
                <p className="text-xs font-medium">Vous avez un code promo ?</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Ajoutez-le directement ci-dessous. Si la remise ramène le total à 0 €, aucune
                  carte bancaire ne sera demandée.
                </p>
              </div>
              {paymentError ? (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4">
                  <p className="text-sm font-semibold text-destructive">Paiement indisponible</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{paymentError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      setPaymentError("");
                      if (returnedSessionId) {
                        verifiedSession.current = null;
                        void finishPayment(returnedSessionId);
                        return;
                      }
                      setClientSecret("");
                      setPublishableKey("");
                      paymentStarted.current = false;
                      setPaymentAttempt((current) => current + 1);
                    }}
                  >
                    {returnedSessionId ? "Vérifier à nouveau" : "Réessayer"}
                  </Button>
                </div>
              ) : verifyingPayment || !clientSecret || !stripePromise ? (
                <div className="grid min-h-48 place-items-center rounded-2xl border bg-background">
                  <div className="text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                    <p className="mt-3 text-sm text-muted-foreground">
                      {verifyingPayment
                        ? "Vérification du paiement…"
                        : "Préparation du paiement sécurisé…"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border bg-background p-2">
                  <EmbeddedCheckoutProvider
                    stripe={stripePromise}
                    options={{
                      clientSecret,
                      onComplete: () => {
                        void completeEmbeddedPayment();
                      },
                    }}
                  >
                    <EmbeddedCheckout />
                  </EmbeddedCheckoutProvider>
                </div>
              )}
            </div>

            <button
              type="button"
              className="mx-auto mt-5 flex items-center text-sm text-muted-foreground hover:text-foreground"
              onClick={() => {
                setStep("forfait");
                setClientSecret("");
                setPublishableKey("");
                setPaymentError("");
                paymentStarted.current = false;
                void persistProgress({
                  data: {
                    stage: "forfait",
                    selectedPlan: plan,
                    billingInterval: yearly ? "yearly" : "monthly",
                  },
                });
              }}
            >
              <ArrowLeft className="mr-1 h-4 w-4" />
              Modifier mon forfait
            </button>
          </section>
        ) : null}
      </div>
    </div>
  );
}
function StepCard({
  icon: Icon,
  eyebrow,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto mt-8 max-w-3xl rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
      <span className="relative grid h-14 w-14 place-items-center rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/15 via-accent to-background text-primary shadow-[0_12px_30px_-16px_hsl(var(--primary)/0.65)]">
        <span className="absolute inset-1 rounded-xl border border-background/70" />
        <Icon className="relative h-6 w-6" strokeWidth={1.7} />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-primary">{eyebrow}</p>
      <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}
function StepActions({
  back,
  next,
  busy = false,
}: {
  back: () => void;
  next: () => void;
  busy?: boolean;
}) {
  return (
    <div className="mt-6 flex items-center justify-between gap-3">
      <Button variant="ghost" onClick={back}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Retour
      </Button>
      <Button onClick={next} disabled={busy}>
        {busy ? "Enregistrement…" : "Continuer"}
        <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );
}
