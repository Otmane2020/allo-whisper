import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createCheckoutSession,
  verifyCheckoutSession,
} from "@/lib/billing.functions";
import {
  formatEuro,
  INSTALLATION_OFFER_ACTIVE,
  mobileCallPacks,
  plans,
  type MobileCallPackId,
} from "@/lib/demo-data";
import { saveOnboardingProgress } from "@/lib/onboarding.functions";

type PlanId = "essentiel" | "boutique" | "volume";
type BillingInterval = "monthly" | "yearly";

export const Route = createFileRoute("/dashboard/paiement")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    plan?: PlanId;
    billing?: BillingInterval;
    mobilePack?: MobileCallPackId;
    session_id?: string;
  } => ({
    ...(["essentiel", "boutique", "volume"].includes(String(search["plan"]))
      ? { plan: search["plan"] as PlanId }
      : {}),
    ...(["monthly", "yearly"].includes(String(search["billing"]))
      ? { billing: search["billing"] as BillingInterval }
      : {}),
    ...(["reception", "mobile30", "mobile60", "mobile120", "mobile240", "mobile600"].includes(
      String(search["mobilePack"]),
    )
      ? { mobilePack: search["mobilePack"] as MobileCallPackId }
      : {}),
    ...(typeof search["session_id"] === "string"
      ? { session_id: search["session_id"] }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "Paiement sécurisé — AlloClient" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: PaymentPage,
});

function sessionIdFromClientSecret(clientSecret: string): string | null {
  const marker = "_secret_";
  const index = clientSecret.indexOf(marker);
  if (index <= 0) return null;
  const sessionId = clientSecret.slice(0, index);
  return /^cs_[A-Za-z0-9_]+$/.test(sessionId) ? sessionId : null;
}

function PaymentPage() {
  const {
    plan = "boutique",
    billing = "monthly",
    mobilePack = "reception",
    session_id: returnedSessionId,
  } = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const checkout = useServerFn(createCheckoutSession);
  const verify = useServerFn(verifyCheckoutSession);
  const persistProgress = useServerFn(saveOnboardingProgress);

  const [clientSecret, setClientSecret] = useState("");
  const [publishableKey, setPublishableKey] = useState("");
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(Boolean(returnedSessionId));
  const startedRef = useRef("");
  const verifiedRef = useRef<string | null>(null);

  const selectedPlan = plans.find((item) => item.id === plan) ?? plans[1]!;
  const selectedMobilePack =
    mobileCallPacks.find((item) => item.id === mobilePack) ?? mobileCallPacks[0]!;
  const checkoutKey = `${plan}:${billing}:${mobilePack}`;
  const stripePromise = useMemo<Promise<Stripe | null> | null>(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    [publishableKey],
  );

  const finishPayment = async (sessionId: string) => {
    if (verifiedRef.current === sessionId) return;
    verifiedRef.current = sessionId;
    setVerifying(true);
    try {
      const result = await verify({ data: { sessionId } });
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }
      if (!result.paid) {
        setError(result.message || "Le paiement est encore en cours de confirmation.");
        toast.info(result.message || "Paiement en cours de confirmation.");
        return;
      }

      const saved = await persistProgress({
        data: {
          stage: "ligne",
          selectedPlan: plan,
          billingInterval: billing,
        },
      });
      if (!saved.ok) {
        console.error("[onboarding] paiement confirmé mais progression non enregistrée");
      }

      await queryClient.invalidateQueries({ queryKey: ["subscription-status"] });
      await queryClient.invalidateQueries({ queryKey: ["line-activation-state"] });
      toast.success("Paiement confirmé. Configurez maintenant votre ligne.");
      void navigate({
        to: "/dashboard/telephone",
        search: { activation: "1" },
        replace: true,
      });
    } catch {
      setError("Le paiement a été reçu, mais sa vérification n'a pas abouti. Réessayez.");
      toast.error("Impossible de vérifier le paiement.");
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (!returnedSessionId) return;
    void finishPayment(returnedSessionId);
  }, [returnedSessionId]);

  useEffect(() => {
    if (returnedSessionId || startedRef.current === checkoutKey) return;
    startedRef.current = checkoutKey;
    setClientSecret("");
    setPublishableKey("");
    setError("");

    void (async () => {
      try {
        const saved = await persistProgress({
          data: {
            stage: "paiement",
            selectedPlan: plan,
            billingInterval: billing,
          },
        });
        if (!saved.ok) {
          setError(saved.message);
          return;
        }

        const result = await checkout({ data: { plan, billing, mobilePack } });
        if (!result.ok || !result.clientSecret || !result.publishableKey) {
          setError(result.message || "Le paiement sécurisé n'a pas pu être préparé.");
          return;
        }
        setClientSecret(result.clientSecret);
        setPublishableKey(result.publishableKey);
      } catch {
        setError("Le paiement sécurisé n'a pas pu être préparé.");
      }
    })();
  }, [returnedSessionId, checkout, persistProgress, plan, billing, mobilePack, checkoutKey]);

  const onComplete = async () => {
    const sessionId = sessionIdFromClientSecret(clientSecret);
    if (!sessionId) {
      setError("Paiement terminé. Actualisez la page pour vérifier votre abonnement.");
      return;
    }
    await finishPayment(sessionId);
  };

  const monthlyPrice =
    billing === "yearly" ? selectedPlan.yearly / 12 : selectedPlan.monthly;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/dashboard/abonnement">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour aux forfaits
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(260px,0.72fr)_minmax(0,1.5fr)]">
        <aside className="h-fit rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
          <Badge variant="secondary">Étape 1 sur 2 · Paiement</Badge>
          <h1 className="mt-4 font-display text-2xl font-bold">Finaliser votre abonnement</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Le formulaire de paiement reste dans votre espace AlloClient. Après validation, vous
            passerez directement au choix de votre ligne.
          </p>

          <div className="mt-6 rounded-2xl bg-secondary/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">{selectedPlan.name}</span>
              {selectedPlan.id === "boutique" ? <Badge>Recommandé</Badge> : null}
            </div>
            <p className="mt-3 font-display text-2xl font-bold">
              {formatEuro(monthlyPrice)}
              <span className="text-xs font-normal text-muted-foreground"> / mois</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {billing === "yearly" ? "Facturation annuelle" : "Facturation mensuelle"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {INSTALLATION_OFFER_ACTIVE ? (
                <>
                  <span className="mr-1 line-through">+ {formatEuro(selectedPlan.setup)}</span>
                  <span className="font-semibold text-primary">installation offerte</span>
                </>
              ) : (
                <>+ {formatEuro(selectedPlan.setup)} d'installation une seule fois</>
              )}
            </p>
          </div>

          <div className="mt-4 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Appels sortants vers mobiles
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="font-semibold">{selectedMobilePack.label}</span>
              <span className="font-semibold">
                {selectedMobilePack.price === 0 ? "0 €" : formatEuro(selectedMobilePack.price)}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {selectedMobilePack.description}
            </p>
          </div>

          <div className="mt-5 space-y-3 text-sm">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              Les données de carte sont traitées directement par notre prestataire de paiement.
            </p>
            <p className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              La ligne téléphonique n'est demandée qu'après confirmation du paiement.
            </p>
          </div>
        </aside>

        <section className="min-h-[620px] rounded-3xl border bg-card p-3 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-3 px-1">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <CreditCard className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold">Paiement sécurisé</h2>
              <p className="text-xs text-muted-foreground">
                Finalisez votre abonnement sans quitter AlloClient.
              </p>
            </div>
          </div>

          <div className="mb-5 rounded-2xl border bg-background p-4">
            <label htmlFor="mobile-pack" className="text-sm font-semibold">
              Appels sortants vers mobiles
            </label>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Votre abonnement couvre la réception IA. Ajoutez un pack prépayé uniquement si vous
              souhaitez rappeler des clients ou appeler des mobiles français.
            </p>
            <select
              id="mobile-pack"
              value={mobilePack}
              onChange={(event) => {
                const nextPack = event.target.value as MobileCallPackId;
                void navigate({
                  to: "/dashboard/paiement",
                  search: { plan, billing, mobilePack: nextPack },
                  replace: true,
                });
              }}
              className="mt-3 h-11 w-full rounded-xl border bg-card px-3 text-sm font-medium outline-none ring-offset-background focus:ring-2 focus:ring-primary"
            >
              {mobileCallPacks.map((pack) => (
                <option key={pack.id} value={pack.id}>
                  {pack.label} · {pack.price === 0 ? "0 €" : formatEuro(pack.price)}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-muted-foreground">
              Pack ponctuel ajouté au paiement initial · sans engagement supplémentaire.
            </p>
          </div>

          {error ? (
            <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-5">
              <p className="font-semibold text-destructive">Paiement indisponible</p>
              <p className="mt-1 text-sm text-muted-foreground">{error}</p>
              <Button asChild variant="outline" className="mt-4">
                <Link
                  to="/dashboard/paiement"
                  search={{ plan, billing, mobilePack }}
                >
                  Réessayer
                </Link>
              </Button>
            </div>
          ) : verifying || !clientSecret || !stripePromise ? (
            <div className="grid min-h-[520px] place-items-center">
              <div className="text-center">
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
                <p className="mt-3 text-sm text-muted-foreground">
                  {verifying ? "Vérification du paiement…" : "Préparation du paiement sécurisé…"}
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border bg-background p-2 sm:p-4">
              <EmbeddedCheckoutProvider
                stripe={stripePromise}
                options={{
                  clientSecret,
                  onComplete: () => {
                    void onComplete();
                  },
                }}
              >
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
