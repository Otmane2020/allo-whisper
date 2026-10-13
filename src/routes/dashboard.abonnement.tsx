import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CreditCard,
  Gauge,
  Loader2,
  Plus,
  PhoneCall,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createCustomerPortalSession,
  createPlanChangePortalSession,
  createUsageRechargeCheckoutSession,
  getSubscriptionStatus,
  getUsageStatus,
  updateAutoRecharge,
} from "@/lib/billing.functions";
import { formatEuro, plans } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/abonnement")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    plan?: "essentiel" | "boutique" | "volume";
    billing?: "monthly" | "yearly";
  } => ({
    ...(["essentiel", "boutique", "volume"].includes(String(search["plan"]))
      ? { plan: search["plan"] as "essentiel" | "boutique" | "volume" }
      : {}),
    ...(["monthly", "yearly"].includes(String(search["billing"]))
      ? { billing: search["billing"] as "monthly" | "yearly" }
      : {}),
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
  trialing: "Actif",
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

function SubscriptionPage() {
  const { plan: requestedPlan, billing: requestedBilling } = Route.useSearch();
  const navigate = Route.useNavigate();

  const fetchStatus = useServerFn(getSubscriptionStatus);
  const fetchUsage = useServerFn(getUsageStatus);
  const portal = useServerFn(createCustomerPortalSession);
  const changePlan = useServerFn(createPlanChangePortalSession);
  const recharge = useServerFn(createUsageRechargeCheckoutSession);
  const setAutoRecharge = useServerFn(updateAutoRecharge);

  const statusQuery = useQuery({
    queryKey: ["subscription-status"],
    queryFn: () => fetchStatus(),
  });
  const usageQuery = useQuery({
    queryKey: ["billing-usage"],
    queryFn: () => fetchUsage(),
    refetchInterval: 15_000,
  });
  const subscription = statusQuery.data;
  const usage = usageQuery.data;

  const [yearly, setYearly] = useState(requestedBilling === "yearly");
  const [selected, setSelected] = useState<"essentiel" | "boutique" | "volume">(
    requestedPlan ?? "boutique",
  );

  useEffect(() => {
    if (
      !requestedPlan &&
      ["essentiel", "boutique", "volume"].includes(subscription?.plan ?? "")
    ) {
      setSelected(subscription?.plan as "essentiel" | "boutique" | "volume");
    }
    if (!requestedBilling && subscription?.billingInterval) {
      setYearly(subscription.billingInterval === "yearly");
    }
  }, [
    requestedBilling,
    requestedPlan,
    subscription?.billingInterval,
    subscription?.plan,
  ]);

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

  const changePlanMutation = useMutation({
    mutationFn: (target: {
      plan: "essentiel" | "boutique" | "volume";
      billing: "monthly" | "yearly";
    }) => changePlan({ data: target }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      window.location.assign(result.url);
    },
    onError: () => toast.error("Le changement de forfait n'a pas pu s'ouvrir."),
  });

  const rechargeMutation = useMutation({
    mutationFn: (pack: "pack30" | "pack100" | "pack300") =>
      recharge({ data: { pack } }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      window.location.assign(result.url);
    },
    onError: () => toast.error("La recharge mobile n'a pas pu s'ouvrir."),
  });

  const autoRechargeMutation = useMutation({
    mutationFn: (enabled: boolean) => setAutoRecharge({ data: { enabled } }),
    onSuccess: async (result) => {
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      await statusQuery.refetch();
    },
    onError: () => toast.error("Impossible de modifier la recharge automatique."),
  });

  const selectedBilling = yearly ? "yearly" : "monthly";
  const currentSelection =
    Boolean(subscription?.active) &&
    subscription?.plan === selected &&
    subscription?.billingInterval === selectedBilling;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header>
        <Badge variant="secondary">Forfait</Badge>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Choisissez votre forfait</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Sélectionnez votre offre et votre rythme de facturation. Le paiement sécurisé s'ouvrira
          à l'étape suivante, directement dans votre espace AlloClient.
        </p>
      </header>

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
        ) : subscription?.active ? (
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="grid gap-1">
              <p className="font-semibold">
                Forfait {plans.find((plan) => plan.id === subscription.plan)?.name ?? subscription.plan ?? "—"}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  ({subscription.billingInterval === "yearly" ? "annuel" : "mensuel"})
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                Statut : {(subscription.status ? STATUS_LABELS[subscription.status] : null) ?? subscription.status ?? "—"} · Prochaine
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
                <p className="font-semibold">
                  {subscription?.status === "incomplete"
                    ? "Paiement non finalisé"
                    : "Aucun abonnement actif"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {subscription?.status === "incomplete"
                    ? "Aucun forfait n'est actif tant que le paiement n'est pas terminé."
                    : "Choisissez un forfait puis finalisez le paiement sécurisé."}
                </p>
              </div>
            </div>
            <Button asChild variant="outline">
              <Link to="/onboarding">Reprendre là où j'en étais</Link>
            </Button>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 font-semibold">
                <Gauge className="h-5 w-5 text-primary" />
                Appels sortants vers mobiles
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Essentiel : aucune émission ; Pro : 30 min mobiles FR incluses et rechargeables ; Volume : mobiles FR illimités avec une ligne téléphonique adaptée compatible. Les appels entrants ne réduisent jamais ce solde.
              </p>
            </div>
            {usage ? (
              <Badge
                variant={
                  usage.status === "quota_exceeded"
                    ? "destructive"
                    : usage.status === "warning"
                      ? "secondary"
                      : usage.status === "ok"
                        ? "success"
                        : "neutral"
                }
              >
                {!usage.outboundAllowed && usage.active
                  ? "Non inclus"
                  : usage.unlimitedOutgoing
                    ? "Illimité"
                  : usage.status === "quota_exceeded"
                  ? "Plafond atteint"
                  : usage.status === "warning"
                    ? "Bientôt au plafond"
                    : usage.status === "ok"
                      ? "Disponible"
                      : "Forfait inactif"}
              </Badge>
            ) : null}
          </div>

          {usageQuery.isPending ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Calcul de votre consommation…
            </p>
          ) : usageQuery.isError || !usage ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-destructive">
                Impossible de calculer la consommation pour le moment.
              </p>
              <Button variant="outline" size="sm" onClick={() => void usageQuery.refetch()}>
                Réessayer
              </Button>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Utilisées (mobiles FR)</p>
                  <p className="mt-1 font-display text-2xl font-bold">{usage.usedMinutes} min</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Incluses</p>
                  <p className="mt-1 font-display text-2xl font-bold">
                    {usage.unlimitedOutgoing ? "Illimité" : usage.includedMinutes === 0 && !usage.outboundAllowed ? "Aucune" : `${usage.includedMinutes} min`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Recharges</p>
                  <p className="mt-1 font-display text-2xl font-bold">
                    {usage.unlimitedOutgoing ? "Sans objet" : `+${usage.rechargeMinutes} min`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Restantes</p>
                  <p className="mt-1 font-display text-2xl font-bold">
                    {usage.unlimitedOutgoing ? "Illimité" : `${usage.remainingMinutes} min`}
                  </p>
                </div>
              </div>

              {usage.unlimitedOutgoing ? (
                <p className="rounded-xl bg-secondary/50 p-3 text-sm text-muted-foreground">
                  Pas de plafond mensuel mobile AlloClient en Volume. Les conditions de la ligne téléphonique adaptée restent applicables.
                </p>
              ) : usage.outboundAllowed ? (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>{usage.usedMinutes} / {usage.availableMinutes} minutes</span>
                    <span>{Math.min(100, usage.usagePercent)} %</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        usage.status === "quota_exceeded" ? "bg-destructive"
                          : usage.status === "warning" ? "bg-amber-500" : "bg-primary",
                      )}
                      style={{ width: `${Math.min(100, Math.max(0, usage.usagePercent))}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {!usage.outboundAllowed && usage.active ? (
                <div className="rounded-2xl border border-border bg-secondary/50 p-4">
                  <p className="font-semibold">Appels sortants non inclus en Essentiel</p>
                  <p className="mt-1 text-sm text-muted-foreground">Passez à Pro ou Volume pour appeler vos clients. La réception reste active.</p>
                </div>
              ) : usage.blocked ? (
                <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-4">
                  <p className="flex items-center gap-2 font-semibold text-destructive">
                    <AlertTriangle className="h-4 w-4" />
                    Crédit mobile épuisé : les nouveaux appels vers mobiles sont bloqués
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Rechargez des minutes mobiles ou passez au forfait supérieur. La réception de vos appels reste disponible.
                  </p>
                </div>
              ) : usage.status === "warning" ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                  <p className="font-semibold">Vous avez utilisé plus de 80 % de votre plafond.</p>
                  <p className="mt-1 text-sm">
                    Vous pouvez recharger maintenant ou laisser la recharge automatique prendre le relais.
                  </p>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/50 p-4">
                <div>
                  <p className="text-sm font-semibold">
                    {usage.rechargePack
                      ? `Ajouter +${usage.rechargePack.minutes} minutes mobiles`
                      : "Recharge mobile indisponible"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {usage.rechargePack
                      ? `${formatEuro(usage.rechargePack.priceCents / 100)} · valable jusqu'à la fin du mois en cours`
                      : usage.unlimitedOutgoing ? "Aucune recharge requise pour Volume." : "Les recharges sont proposées uniquement en Pro."}
                  </p>
                </div>
                {usage.rechargePack ? (
                  <Button
                    onClick={() => rechargeMutation.mutate(usage.rechargePack!.id)}
                    disabled={
                      rechargeMutation.isPending ||
                      !subscription?.configured ||
                      !usage.rechargeStorageReady
                    }
                  >
                    {rechargeMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="mr-2 h-4 w-4" />
                    )}
                    Recharger
                  </Button>
                ) : null}
              </div>

              {!usage.rechargeStorageReady ? (
                <p className="text-xs text-destructive">
                  La table Supabase des recharges n'est pas encore disponible : appliquez la migration 0013 avant d'encaisser une recharge.
                </p>
              ) : null}
            </>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Réception IA illimitée · appels sortants selon le forfait</p>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              Essentiel : pas d'émission. Pro : 30 minutes mobiles incluses avec recharge
              manuelle ou automatique possible. Volume : pas de quota mensuel mobile avec la
              ligne téléphonique adaptée adéquate. Les appels entrants restent disponibles.
            </p>
          </div>
          {subscription?.active && usage?.plan === "boutique" ? (
            <Button
              type="button"
              variant={subscription.autoRechargeEnabled ? "default" : "outline"}
              disabled={autoRechargeMutation.isPending || !subscription.configured}
              onClick={() =>
                autoRechargeMutation.mutate(!subscription.autoRechargeEnabled)
              }
              className="shrink-0"
            >
              {autoRechargeMutation.isPending
                ? "Mise à jour…"
                : subscription.autoRechargeEnabled
                  ? "Recharge auto activée"
                  : "Activer la recharge auto"}
            </Button>
          ) : null}
        </div>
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
                {plan.id === "boutique" ? <Badge>Recommandé</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{plan.tagline}</p>
              <p className="mt-5 font-display text-3xl font-bold">
                {formatEuro(yearly ? plan.yearly / 12 : plan.monthly)}
                <span className="text-sm font-normal text-muted-foreground"> / mois</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {subscription?.active ? (
                  <span>Frais d'installation non refacturés lors d'un changement de forfait</span>
                ) : (
                  <>
                    <span className="mr-1 line-through">+ {formatEuro(plan.setupBase)}</span>
                    <span className="font-semibold text-primary">
                      {plan.setup === 0
                        ? "installation offerte (−100 %)"
                        : `+ ${formatEuro(plan.setup)} d'installation (−${plan.setupDiscountPercent} %)`}
                    </span>
                    <span className="mt-1 block">Frais uniques à la première souscription</span>
                  </>
                )}
              </p>
              <div className="mt-4 rounded-2xl bg-secondary/60 p-3 text-sm">
                <p className="font-semibold text-primary">{plan.reception}</p>
                <p className="mt-1 font-medium">{plan.outgoing}</p>
                <p className="mt-1 text-xs text-muted-foreground">{plan.recharge}</p>
              </div>
              <div className="mt-3 rounded-2xl border border-border p-3 text-xs">
                <p className="font-semibold">Ligne téléphonique {plan.ovh.offer} : +{formatEuro(plan.ovh.monthlyExVat)} HT/mois ({formatEuro(plan.ovh.monthlyIncVat)} TTC)</p>
                <p className="mt-2">{plan.ovh.fixedCalling}</p>
                <p className="mt-1">{plan.ovh.mobileCalling}</p>
                <p className="mt-2 text-muted-foreground">Option de ligne distincte, non facturée par Stripe AlloClient.</p>
              </div>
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
            {subscription?.active
              ? "Stripe vous affiche le nouveau forfait et le prorata éventuel avant confirmation. Aucun second abonnement n’est créé."
              : "Le formulaire de paiement s'ouvrira sur une page dédiée de votre espace, avec la navigation AlloClient toujours visible."}
          </p>
        </div>
        <Button
          className="mt-4 w-full bg-signal text-signal-foreground hover:bg-signal/90 sm:mt-0 sm:w-auto"
          disabled={
            !subscription?.configured ||
            currentSelection ||
            changePlanMutation.isPending
          }
          onClick={() => {
            if (subscription?.active) {
              if (currentSelection) return;
              changePlanMutation.mutate({
                plan: selected,
                billing: selectedBilling,
              });
              return;
            }
            void navigate({
              to: "/dashboard/paiement",
              search: {
                plan: selected,
                billing: selectedBilling,
              },
            });
          }}
        >
          {!subscription?.configured
            ? "Paiement en cours d'activation"
            : changePlanMutation.isPending
              ? "Ouverture Stripe…"
              : currentSelection
                ? "Forfait actuel"
                : subscription?.active
                  ? "Changer de forfait avec Stripe"
                  : "Continuer"}
        </Button>
      </section>


      <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4">
        <p className="text-sm font-semibold">Étape 2 après paiement : votre ligne</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Après confirmation du paiement, vous choisirez soit un nouveau numéro français (01, 02, 03,
          04, 05 ou 09), soit le raccordement de votre numéro actuel.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <ShieldCheck className="h-4 w-4" /> Sans engagement
        </span>
        <span className="flex items-center gap-1">
          <PhoneCall className="h-4 w-4" /> Ligne téléphonique en option
        </span>
      </div>
    </div>
  );
}
