import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatEuro, plans } from "@/lib/demo-data";

export function Pricing() {
  const [yearly, setYearly] = useState(false);

  return (
    <section id="tarifs" className="scroll-mt-24 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <Badge variant="secondary">Tarifs</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Installation, abonnement, minutes : tout est affiché</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Frais d'installation payés une seule fois, puis un abonnement sans engagement avec des minutes incluses.
          </p>

          <div className="mx-auto mt-6 inline-flex rounded-full border bg-card p-1">
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                !yearly ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Mensuel
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                yearly ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Annuel <span className="ml-1 text-xs opacity-80">−2 mois</span>
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col rounded-3xl border bg-card p-6 shadow-sm",
                plan.highlighted && "border-primary ring-2 ring-primary/20",
              )}
            >
              {plan.note ? (
                <Badge className="mb-3 w-fit bg-signal text-signal-foreground hover:bg-signal">{plan.note}</Badge>
              ) : null}
              <h3 className="font-display text-xl font-bold">{plan.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{plan.tagline}</p>

              <p className="mt-5 font-display text-4xl font-bold">
                {formatEuro(yearly ? Math.round(plan.yearly / 12) : plan.monthly)}
                <span className="text-base font-medium text-muted-foreground"> /mois</span>
              </p>
              <p className="text-sm text-muted-foreground">
                {yearly
                  ? `${formatEuro(plan.yearly)} facturés une fois par an`
                  : "Facturé chaque mois, sans engagement"}
              </p>
              <p className="mt-2 inline-flex w-fit rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
                + {formatEuro(plan.setup)} d'installation, une seule fois
              </p>
              <p className="mt-3 text-sm font-medium text-primary">{plan.minutes}</p>
              <p className="text-xs text-muted-foreground">{plan.extraMinute}</p>

              <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button asChild className="mt-6" variant={plan.highlighted ? "default" : "outline"}>
                <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                  Configurer mon agent
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
