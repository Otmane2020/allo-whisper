import { Link } from "@tanstack/react-router";
import { Check, Infinity, PhoneIncoming, PhoneOutgoing, Zap } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatEuro, INSTALLATION_OFFER_ACTIVE, plans } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

export function Pricing() {
  const [yearly, setYearly] = useState(false);

  return (
    <section id="tarifs" className="scroll-mt-24 bg-card py-16 sm:py-20 lg:py-24">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-10 px-4 sm:px-8 lg:px-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#56635C]">
            Tarifs simples
          </span>
          <h2 className="mt-4 font-display text-4xl font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-5xl">
            La réception reste ouverte.{" "}
            <span className="rounded-2xl bg-accent px-3 py-0.5">Vous payez surtout ce que vous appelez.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#56635C] sm:text-lg">
            Chaque forfait inclut la réception IA et un volume d'appels sortants vers mobiles.
            Quand ce volume est épuisé, vous pouvez recharger manuellement ou activer la recharge
            automatique. Aucun pack à choisir au premier paiement.
          </p>
        </div>

        <div className="mx-auto inline-flex rounded-full border border-border bg-background p-1.5">
          <button
            type="button"
            onClick={() => setYearly(false)}
            className={cn(
              "h-11 rounded-full px-5 text-sm font-semibold transition",
              !yearly ? "bg-ink text-ink-foreground" : "text-ink hover:bg-secondary",
            )}
          >
            Mensuel
          </button>
          <button
            type="button"
            onClick={() => setYearly(true)}
            className={cn(
              "h-11 rounded-full px-5 text-sm font-semibold transition",
              yearly ? "bg-ink text-ink-foreground" : "text-ink hover:bg-secondary",
            )}
          >
            Annuel · 2 mois offerts
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const displayedPrice = yearly ? plan.yearly / 12 : plan.monthly;
            return (
              <article
                key={plan.id}
                className={cn(
                  "relative flex flex-col overflow-hidden rounded-[30px] border p-6 shadow-sm sm:p-7",
                  plan.highlighted
                    ? "border-ink bg-ink text-ink-foreground shadow-[0_24px_70px_rgba(14,31,25,0.16)]"
                    : "border-border bg-background",
                )}
              >
                {plan.highlighted ? (
                  <div className="absolute right-0 top-0 rounded-bl-2xl bg-accent px-4 py-2 text-xs font-extrabold uppercase tracking-[0.08em] text-ink">
                    Recommandé
                  </div>
                ) : null}

                <div className="min-h-7">
                  {plan.note ? (
                    <Badge variant={plan.highlighted ? "secondary" : "success"}>{plan.note}</Badge>
                  ) : null}
                </div>

                <h3 className="mt-3 font-display text-2xl font-bold">{plan.name}</h3>
                <p
                  className={cn(
                    "mt-2 min-h-[66px] text-sm leading-relaxed",
                    plan.highlighted ? "text-ink-foreground/68" : "text-[#56635C]",
                  )}
                >
                  {plan.tagline}
                </p>

                <div className="mt-6 flex items-end gap-2">
                  <span
                    className={cn(
                      "font-display text-5xl font-extrabold tracking-[-0.045em]",
                      plan.highlighted && "text-accent",
                    )}
                  >
                    {formatEuro(displayedPrice)}
                  </span>
                  <span
                    className={cn(
                      "pb-1.5 text-sm",
                      plan.highlighted ? "text-ink-foreground/60" : "text-[#56635C]",
                    )}
                  >
                    / mois
                  </span>
                </div>
                <p
                  className={cn(
                    "mt-1 text-xs",
                    plan.highlighted ? "text-ink-foreground/55" : "text-[#68716C]",
                  )}
                >
                  {yearly
                    ? `${formatEuro(plan.yearly)} facturés une fois par an`
                    : "Facturation mensuelle · sans engagement"}
                </p>

                <div
                  className={cn(
                    "mt-6 grid gap-3 rounded-2xl border p-4",
                    plan.highlighted
                      ? "border-ink-foreground/15 bg-ink-foreground/[0.05]"
                      : "border-border bg-card",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-ink">
                      <PhoneIncoming className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-semibold">{plan.reception}</p>
                      <p
                        className={cn(
                          "mt-0.5 text-xs",
                          plan.highlighted ? "text-ink-foreground/55" : "text-[#68716C]",
                        )}
                      >
                        Appels entrants vers votre standard, 24 h/24 selon vos règles.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-ink">
                      <PhoneOutgoing className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-semibold">{plan.outgoing}</p>
                      <p
                        className={cn(
                          "mt-0.5 text-xs",
                          plan.highlighted ? "text-ink-foreground/55" : "text-[#68716C]",
                        )}
                      >
                        {plan.recharge}
                      </p>
                    </div>
                  </div>
                </div>

                <ul className="mt-6 flex flex-1 flex-col gap-3 text-sm leading-snug">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2.5">
                      <Check
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0",
                          plan.highlighted ? "text-accent" : "text-primary",
                        )}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div
                  className={cn(
                    "mt-6 border-t pt-4 text-xs",
                    plan.highlighted ? "border-ink-foreground/15" : "border-border",
                  )}
                >
                  {INSTALLATION_OFFER_ACTIVE ? (
                    <span>
                      <span className="mr-1 line-through opacity-55">
                        Installation {formatEuro(plan.setup)}
                      </span>
                      <strong className={plan.highlighted ? "text-accent" : "text-primary"}>
                        offerte actuellement
                      </strong>
                    </span>
                  ) : (
                    <span>Installation : {formatEuro(plan.setup)} une seule fois</span>
                  )}
                </div>

                <Button
                  asChild
                  className={cn(
                    "mt-5 h-12 text-sm font-bold",
                    plan.highlighted && "bg-accent text-ink hover:bg-accent/90",
                  )}
                  variant={plan.highlighted ? "default" : "outline"}
                >
                  <Link
                    to="/auth"
                    search={{
                      mode: "signup",
                      next:
                        "/onboarding?plan=" +
                        plan.id +
                        "&billing=" +
                        (yearly ? "yearly" : "monthly"),
                    }}
                  >
                    Choisir {plan.name}
                  </Link>
                </Button>
              </article>
            );
          })}
        </div>

        <div className="grid gap-3 rounded-[26px] border border-border bg-background p-5 sm:grid-cols-3 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/70 text-ink">
              <Infinity className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">Réception sans quota d'appels</p>
              <p className="mt-1 text-xs leading-relaxed text-[#56635C]">
                Le quota mobile ne bloque jamais un appel entrant.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/70 text-ink">
              <PhoneOutgoing className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">Les fixes ne consomment pas le quota mobile</p>
              <p className="mt-1 text-xs leading-relaxed text-[#56635C]">
                Le compteur est réservé aux appels sortants vers mobiles français.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/70 text-ink">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">Recharge automatique contrôlable</p>
              <p className="mt-1 text-xs leading-relaxed text-[#56635C]">
                Activez-la au paiement ou gérez-la ensuite depuis votre abonnement.
              </p>
            </div>
          </div>
        </div>

        <p className="mx-auto max-w-4xl text-center text-xs leading-relaxed text-[#68716C]">
          Les appels internationaux et numéros spéciaux peuvent être facturés différemment par
          l'opérateur. La réception illimitée concerne le nombre d'appels entrants traités par le
          standard AlloClient dans le cadre d'un usage professionnel normal.
        </p>
      </div>
    </section>
  );
}
