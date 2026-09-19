import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, CreditCard, PhoneCall, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createCheckoutSession, getBillingStatus } from "@/lib/billing.functions";
import { formatEuro, plans } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/abonnement")({
  validateSearch: (search: Record<string, unknown>): { paiement?: string } =>
    typeof search["paiement"] === "string" ? { paiement: search["paiement"] } : {},
  head: () => ({ meta: [{ title: "Abonnement et paiement — AlloClient" }] }),
  loader: () => getBillingStatus(),
  component: SubscriptionPage,
});

function SubscriptionPage() {
  const billing = Route.useLoaderData();
  const { paiement } = Route.useSearch();
  const checkout = useServerFn(createCheckoutSession);
  const [yearly, setYearly] = useState(false);
  const [selected, setSelected] = useState<"essentiel" | "boutique" | "volume">("boutique");
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    setBusy(true);
    try {
      const result = await checkout({
        data: { plan: selected, billing: yearly ? "yearly" : "monthly", areaCode: "01" },
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      window.location.assign(result.url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header>
        <Badge variant="secondary">Mon abonnement</Badge>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Forfait et paiement</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Choisissez votre forfait. Le paiement est sécurisé par Stripe et vous pourrez résilier à
          tout moment.
        </p>
      </header>
      {billing?.status === "active" || billing?.status === "trialing" ? (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
          <p className="font-semibold">Abonnement actif · {billing.plan}</p>
          <p className="mt-1 text-sm">
            Votre paiement a été confirmé par Stripe. Nous préparons votre numéro français.
          </p>
        </div>
      ) : paiement === "traitement" ? (
        <div className="mt-6 rounded-2xl border bg-card p-5">
          <p className="font-semibold">Confirmation du paiement en cours</p>
          <p className="mt-1 text-sm text-muted-foreground">Stripe confirme votre abonnement. Actualisez cette page dans quelques secondes.</p>
        </div>
      ) : null}
      <section className="mt-6 grid gap-4 rounded-3xl border bg-card p-5 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold">Mode découverte</p>
            <p className="text-sm text-muted-foreground">
              Configurez et testez Léa avant l'activation.
            </p>
          </div>
        </div>
        <Button asChild variant="outline">
          <Link to="/onboarding">Reprendre la mise en place</Link>
        </Button>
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
        <Button
          className="mt-4 w-full bg-signal text-signal-foreground hover:bg-signal/90 sm:mt-0 sm:w-auto"
          onClick={() => void pay()}
          disabled={busy}
        >
          {busy ? "Ouverture…" : "Continuer vers le paiement"}
        </Button>
      </section>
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
