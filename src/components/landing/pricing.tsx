import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  formatEuro,
  INSTALLATION_OFFER_ACTIVE,
  mobileCallPacks,
  plans,
} from "@/lib/demo-data";

export function Pricing() {
  const [yearly, setYearly] = useState(false);

  return (
    <section id="tarifs" className="scroll-mt-24 bg-card py-24">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-6 sm:px-10 lg:px-20">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="flex max-w-[780px] flex-col gap-4">
            <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#56635C]">
              Tarifs
            </span>
            <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
              Votre standard téléphonique IA dès{" "}
              <span className="rounded-2xl bg-accent px-3 py-0.5">9,99 €/mois</span>
            </h2>
            <p className="text-lg leading-relaxed text-[#56635C]">
              Les forfaits couvrent la réception de vos appels par l'IA. Les appels sortants vers
              les mobiles sont ajoutés uniquement si vous en avez besoin, sous forme de packs
              prépayés choisis au paiement. Les frais d'installation sont actuellement offerts.
            </p>
          </div>

          <div className="inline-flex gap-1 self-start rounded-full bg-[#F1EEE3] p-1.5">
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={cn(
                "h-12 rounded-full px-6 text-base font-semibold transition-colors",
                !yearly ? "bg-ink text-ink-foreground" : "text-ink hover:bg-ink/5",
              )}
            >
              Mensuel
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={cn(
                "h-12 rounded-full px-6 text-base font-semibold transition-colors",
                yearly ? "bg-ink text-ink-foreground" : "text-ink hover:bg-ink/5",
              )}
            >
              Annuel −2 mois
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col gap-5 rounded-[28px] border p-9",
                plan.highlighted
                  ? "border-transparent bg-ink text-ink-foreground"
                  : "border-border bg-background",
              )}
            >
              <div className="flex h-8 items-center">
                {plan.note ? <Badge variant="success">{plan.note}</Badge> : null}
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display text-2xl font-bold tracking-[-0.015em]">{plan.name}</h3>
                <p
                  className={cn(
                    "text-base leading-snug",
                    plan.highlighted ? "text-ink-foreground/70" : "text-[#56635C]",
                  )}
                >
                  {plan.tagline}
                </p>
              </div>

              <p className="flex items-baseline gap-2">
                <span
                  className={cn(
                    "font-display text-[56px] font-extrabold leading-none tracking-[-0.04em] sm:text-[72px]",
                    plan.highlighted && "text-accent",
                  )}
                >
                  {formatEuro(yearly ? plan.yearly : plan.monthly)}
                </span>
                <span
                  className={cn(
                    "font-mono text-[15px]",
                    plan.highlighted ? "text-ink-foreground/60" : "text-[#56635C]",
                  )}
                >
                  /{yearly ? "an" : "mois"}
                </span>
              </p>
              <div
                className={cn(
                  "flex flex-col gap-1 text-sm",
                  plan.highlighted ? "text-ink-foreground/60" : "text-[#56635C]",
                )}
              >
                <span>
                  {yearly
                    ? `${formatEuro(plan.yearly)} facturés une fois par an`
                    : "Facturé chaque mois, sans engagement"}
                </span>
                <span
                  className={cn(
                    "font-semibold",
                    plan.highlighted ? "text-ink-foreground" : "text-foreground",
                  )}
                >
                  {INSTALLATION_OFFER_ACTIVE ? (
                    <>
                      <span className="mr-2 line-through opacity-55">
                        + {formatEuro(plan.setup)} d'installation
                      </span>
                      <span className={plan.highlighted ? "text-accent" : "text-primary"}>
                        OFFERT
                      </span>
                    </>
                  ) : (
                    <>+ {formatEuro(plan.setup)} d'installation, une seule fois</>
                  )}
                </span>
              </div>

              <div
                className={cn(
                  "flex flex-col gap-0.5 border-y py-4",
                  plan.highlighted ? "border-ink-foreground/15" : "border-border",
                )}
              >
                <span className="text-lg font-semibold">{plan.minutes}</span>
                <span
                  className={cn(
                    "text-[15px]",
                    plan.highlighted ? "text-ink-foreground/60" : "text-[#56635C]",
                  )}
                >
                  {plan.extraMinute}
                </span>
              </div>

              <ul className="flex flex-1 flex-col gap-3 text-base leading-snug">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2.5">
                    <Check
                      className={cn(
                        "mt-0.5 h-5 w-5 shrink-0",
                        plan.highlighted ? "text-accent" : "text-foreground",
                      )}
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button
                asChild
                className={cn(
                  "h-14 text-base",
                  plan.highlighted && "bg-accent text-ink hover:bg-accent/90",
                )}
              >
                <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
                  Configurer mon agent
                </Link>
              </Button>
            </div>
          ))}
        </div>

        <div className="rounded-[28px] border border-border bg-background p-6 sm:p-8">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-[#56635C]">
              Appels sortants vers mobiles
            </span>
            <h3 className="font-display text-2xl font-bold">Ajoutez seulement le volume dont vous avez besoin</h3>
            <p className="max-w-3xl text-sm leading-relaxed text-[#56635C] sm:text-base">
              Par défaut, votre forfait est en <strong>réception seulement</strong>. Au paiement,
              choisissez un pack mobile prépayé si votre agent doit rappeler des clients ou lancer
              des appels sortants vers des numéros mobiles français.
            </p>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mobileCallPacks.map((pack) => (
              <div
                key={pack.id}
                className={cn(
                  "rounded-2xl border p-4",
                  pack.id === "reception"
                    ? "border-primary/30 bg-primary/5"
                    : "border-border bg-card",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{pack.label}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#56635C]">
                      {pack.description}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-lg font-bold">
                    {pack.price === 0 ? "0 €" : formatEuro(pack.price)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#56635C]">
            Packs prépayés, sans engagement supplémentaire. Les appels vers les fixes restent gérés
            selon la configuration téléphonique de votre ligne. Les appels mobiles sortants ne sont
            pas compris dans les minutes IA de réception.
          </p>
        </div>
      </div>
    </section>
  );
}
