import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CreditCard,
  Loader2,
  PhoneCall,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createCheckoutSession,
  createCustomerPortalSession,
  getSubscriptionStatus,
  verifyCheckoutSession,
} from "@/lib/billing.functions";
import { formatEuro, plans } from "@/lib/demo-data";
import { cn } from "@/lib/utils";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

export const Route = createFileRoute("/dashboard/abonnement")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    paiement?: string;
    session_id?: string;
    plan?: "essentiel" | "boutique" | "volume";
    billing?: "monthly" | "yearly";
    checkout?: string;
  } => ({
    ...(typeof search["paiement"] === "string" ? { paiement: search["paiement"] } : {}),
    ...(typeof search["session_id"] === "string" ? { session_id: search["session_id"] } : {}),
    ...(["essentiel", "boutique", "volume"].includes(String(search["plan"]))
      ? { plan: search["plan"] as "essentiel" | "boutique" | "volume" }
      : {}),
    ...(["monthly", "yearly"].includes(String(search["billing"]))
      ? { billing: search["billing"] as "monthly" | "yearly" }
      : {}),
    ...(search["checkout"] === "1" ? { checkout: "1" } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Abonnement et paiement — AlloClient" },
      {
        name: "description",
        content:
          "Gérez votre forfait AlloClient, votre paiement sécurisé Stripe et votre prochaine échéance.",
      },
      { property: "og:title", content: "Abonnement AlloClient" },
      {
        property: "og:description",
        content: "Forfait, statut de paiement et gestion de votre abonnement AlloClient.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SubscriptionPage,
});

const STATUS_LABELS: Record<string, string> = {
  active: "Actif",
  trialing: "Période d'essai",
  past_due: "Paiement en retard",
  canceled: "Résilié",
  unpaid: "Impayé",
  incomplete: "En attente de paiement",
  incomplete_expired: "Paiement expiré",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function checkoutSessionIdFromClientSecret(clientSecret: string): string | null {
  const marker = "_secret_";
  const index = clientSecret.indexOf(marker);
  if (index <= 0) return null;
  const sessionId = clientSecret.slice(0, index);
  return /^cs_[A-Za-z0-9_]+$/.test(sessionId) ? sessionId : null;
}

function SubscriptionPage() {
  const {
    paiement,
    session_id: sessionId,
    plan: requestedPlan,
    billing: requestedBilling,
    checkout: requestedCheckout,
  } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();

  const fetchStatus = useServerFn(getSubscriptionStatus);
  const checkout = useServerFn(createCheckoutSession);
  const verify = useServerFn(verifyCheckoutSession);
  const portal = useServerFn(createCustomerPortalSession);

  const statusQuery = useQuery({
    queryKey: ["subscription-status"],
    queryFn: () => fetchStatus(),
  });
  const subscription = statusQuery.data;

  const [yearly, setYearly] = useState(requestedBilling === "yearly");
  const [selected, setSelected] = useState<"essentiel" | "boutique" | "volume">(
    requestedPlan ?? "boutique",
  );
  const [confirmed, setConfirmed] = useState<null | "paid" | "pending">(null);
  const [embeddedCheckout, setEmbeddedCheckout] = useState<{
    clientSecret: string;
    publishableKey: string;
  } | null>(null);
  const verifiedRef = useRef<string | null>(null);
  const onboardingCheckoutStarted = useRef(false);

  // Le paramètre d'URL ne prouve rien : on vérifie la session auprès du serveur.
  useEffect(() => {
    if (!sessionId || verifiedRef.current === sessionId) return;
    verifiedRef.current = sessionId;
    void (async () => {
      const result = await verify({ data: { sessionId } });
      if (!result.ok) {
        toast.error(result.message);
        setConfirmed("pending");
        return;
      }
      setConfirmed(result.paid ? "paid" : "pending");
      if (!result.paid) toast.info(result.message);
      await queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      if (result.paid) {
        toast.success("Paiement confirmé. Activez maintenant votre ligne.");
        window.setTimeout(() => {
          void navigate({
            to: "/dashboard/telephone",
            search: { activation: "1" },
            replace: true,
          });
        }, 700);
        return;
      }
      void navigate({ search: {}, replace: true });
    })();
  }, [sessionId, verify, queryClient, navigate]);

  const checkoutMutation = useMutation({
    mutationFn: () =>
      checkout({ data: { plan: selected, billing: yearly ? "yearly" : "monthly" } }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setEmbeddedCheckout({
        clientSecret: result.clientSecret,
        publishableKey: result.publishableKey,
      });
      window.setTimeout(() => {
        document.getElementById("paiement-stripe")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    },
    onError: () => toast.error("Le paiement sécurisé n'a pas pu s'ouvrir."),
  });

  useEffect(() => {
    if (
      requestedCheckout !== "1" ||
      !subscription?.configured ||
      onboardingCheckoutStarted.current ||
      checkoutMutation.isPending ||
      embeddedCheckout
    ) {
      return;
    }
    onboardingCheckoutStarted.current = true;
    checkoutMutation.mutate();
  }, [
    requestedCheckout,
    subscription?.configured,
    checkoutMutation,
    embeddedCheckout,
  ]);

  const handleEmbeddedCheckoutComplete = async () => {
    const clientSecret = embeddedCheckout?.clientSecret;
    const checkoutSessionId = clientSecret
      ? checkoutSessionIdFromClientSecret(clientSecret)
      : null;

    if (!checkoutSessionId) {
      toast.info("Paiement reçu. Vérification de votre abonnement…");
      await queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      return;
    }

    const result = await verify({ data: { sessionId: checkoutSessionId } });
    if (!result.ok || !result.paid) {
      setConfirmed("pending");
      toast.info(result.message || "Paiement en cours de confirmation.");
      await queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      return;
    }

    setConfirmed("paid");
    await queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
    toast.success("Paiement confirmé. Activez maintenant votre ligne.");
    void navigate({
      to: "/dashboard/telephone",
      search: { activation: "1" },
      replace: true,
    });
  };

  const portalMutation = useMutation({
    mutationFn: () => portal({}),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      window.location.assign(result.url);
    },
    onError: () => toast.error("Le portail de gestion n'a pas pu s'ouvrir."),
  });


  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header>
        <Badge variant="secondary">Mon abonnement</Badge>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Forfait et paiement</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Choisissez votre forfait. Le paiement est sécurisé par Stripe : aucune carte bancaire
          n'est saisie ni conservée dans AlloClient.
        </p>
      </header>

      {confirmed === "paid" ? (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
          <p className="font-semibold">Paiement vérifié</p>
          <p className="mt-1 text-sm">
            Paiement confirmé. Vous allez maintenant choisir votre numéro et son mode de raccordement.
          </p>
        </div>
      ) : null}
      {confirmed === "pending" ? (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
          <p className="font-semibold">Paiement en cours de confirmation</p>
          <p className="mt-1 text-sm">
            Votre banque n'a pas encore validé le paiement. Actualisez cette page dans quelques
            instants.
          </p>
        </div>
      ) : null}
      {paiement === "annule" ? (
        <div className="mt-6 rounded-2xl border border-muted bg-muted/40 p-5">
          <p className="font-semibold">Paiement annulé</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Aucun montant n'a été débité. Vous pouvez relancer le paiement quand vous voulez.
          </p>
        </div>
      ) : null}

      {subscription && !subscription.configured ? (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
          <p className="font-semibold">Paiement bientôt disponible</p>
          <p className="mt-1 text-sm">
            La connexion sécurisée à Stripe est en cours d'activation. Aucun paiement ne peut être
            lancé ni débité tant qu'elle n'est pas terminée.
          </p>
        </div>
      ) : null}

      {/* État réel de l'abonnement */}
      <section className="mt-6 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        {statusQuery.isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Chargement de votre abonnement…
          </p>
        ) : statusQuery.isError ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex items-center gap-2 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4" /> Impossible de lire votre abonnement.
            </p>
            <Button variant="outline" size="sm" onClick={() => void statusQuery.refetch()}>
              Réessayer
            </Button>
          </div>
        ) : subscription?.status ? (
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="grid gap-1">
              <p className="font-semibold">
                Forfait {subscription.plan ?? "—"}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  ({subscription.billingInterval === "yearly" ? "annuel" : "mensuel"})
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                Statut : {STATUS_LABELS[subscription.status] ?? subscription.status} · Prochaine
                échéance : {formatDate(subscription.currentPeriodEnd)}
              </p>
              {subscription.cancelAtPeriodEnd ? (
                <p className="text-sm text-amber-700">
                  Résiliation programmée à la fin de la période en cours.
                </p>
              ) : null}
            </div>
            <Button
              variant="outline"
              onClick={() => portalMutation.mutate()}
              disabled={portalMutation.isPending}
            >
              {portalMutation.isPending ? "Ouverture…" : "Gérer mon abonnement"}
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold">Aucun abonnement actif</p>
                <p className="text-sm text-muted-foreground">
                  Configurez et testez Léa, puis activez votre forfait.
                </p>
              </div>
            </div>
            <Button asChild variant="outline">
              <Link to="/onboarding">Reprendre la mise en place</Link>
            </Button>
          </div>
        )}
      </section>

      <div className="mt-6 flex justify-center">
        <div className="inline-flex rounded-full border bg-card p-1">
          <button
            type="button"
            onClick={() => setYearly(false)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium",
              !yearly && "bg-primary text-primary-foreground",
            )}
          >
            Mensuel
          </button>
          <button
            type="button"
            onClick={() => setYearly(true)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium",
              yearly && "bg-primary text-primary-foreground",
            )}
          >
            Annuel · 2 mois offerts
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {plans.map((plan) => {
          const active = selected === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelected(plan.id)}
              className={cn(
                "flex flex-col rounded-3xl border bg-card p-6 text-left shadow-sm transition",
                active ? "border-primary ring-2 ring-primary/15" : "hover:border-primary/30",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">{plan.name}</h2>
                {active ? <Badge>Choisi</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{plan.tagline}</p>
              <p className="mt-5 font-display text-3xl font-bold">
                {formatEuro(yearly ? Math.round(plan.yearly / 12) : plan.monthly)}
                <span className="text-sm font-normal text-muted-foreground"> / mois</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                + {formatEuro(plan.setup)} d'installation une seule fois
              </p>
              <p className="mt-3 text-sm font-semibold text-primary">{plan.minutes}</p>
              <ul className="mt-5 space-y-2 text-sm">
                {plan.features.slice(0, 5).map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {feature}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <section className="mt-6 rounded-3xl bg-ink p-6 text-ink-foreground sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <CreditCard className="h-5 w-5 text-signal" /> Paiement sécurisé
          </p>
          <p className="mt-1 text-sm text-ink-foreground/65">
            Carte bancaire via Stripe. Aucun numéro de carte n'est conservé par AlloClient.
          </p>
        </div>
        {!embeddedCheckout ? (
          <Button
            className="mt-4 w-full bg-signal text-signal-foreground hover:bg-signal/90 sm:mt-0 sm:w-auto"
            onClick={() => checkoutMutation.mutate()}
            disabled={checkoutMutation.isPending || !subscription?.configured}
          >
            {checkoutMutation.isPending
              ? "Ouverture…"
              : subscription?.configured
                ? "Continuer vers le paiement"
                : "Paiement en cours d'activation"}
          </Button>
        ) : null}
      </section>

      {embeddedCheckout ? (
        <section
          id="paiement-stripe"
          className="mt-6 scroll-mt-6 rounded-3xl border bg-card p-4 shadow-sm sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">Finaliser votre abonnement</p>
              <p className="text-sm text-muted-foreground">
                Paiement sécurisé, directement dans AlloClient.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setEmbeddedCheckout(null)}>
              Modifier
            </Button>
          </div>
          <div className="overflow-hidden rounded-2xl border bg-background p-2 sm:p-4">
            <EmbeddedCheckoutProvider
              stripe={loadStripe(embeddedCheckout.publishableKey)}
              options={{
                clientSecret: embeddedCheckout.clientSecret,
                onComplete: () => {
                  void handleEmbeddedCheckoutComplete();
                },
              }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        </section>
      ) : null}

      <div className="mt-5 flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <ShieldCheck className="h-4 w-4" /> Sans engagement
        </span>
        <span className="flex items-center gap-1">
          <PhoneCall className="h-4 w-4" /> Numéro français inclus
        </span>
      </div>
    </div>
  );
}
