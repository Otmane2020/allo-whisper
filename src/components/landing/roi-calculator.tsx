import { useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { plans } from "@/lib/demo-data";

const euro = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export function RoiCalculator() {
  const [callsPerMonth, setCallsPerMonth] = useState(420);
  const [missedRate, setMissedRate] = useState(22);
  const [clientValue, setClientValue] = useState(180);
  const [conversion, setConversion] = useState(35);
  const [staffCost, setStaffCost] = useState(1400);

  const result = useMemo(() => {
    const missed = Math.round((callsPerMonth * missedRate) / 100);
    const recovered = Math.round((missed * conversion) / 100);
    const recoveredRevenue = recovered * clientValue;
    const planCost = plans[1]!.monthly;
    const savings = Math.max(0, staffCost - planCost);
    const total = recoveredRevenue + savings;
    const roi = planCost > 0 ? Math.round((total / planCost) * 10) / 10 : 0;
    const paybackDays = total > 0 ? Math.max(1, Math.round((planCost / total) * 30)) : 30;
    return { missed, recovered, recoveredRevenue, savings, total, roi, planCost, paybackDays };
  }, [callsPerMonth, missedRate, clientValue, conversion, staffCost]);

  const fields = [
    {
      label: "Appels reçus par mois",
      value: callsPerMonth,
      set: setCallsPerMonth,
      min: 50,
      max: 3000,
      step: 10,
      suffix: "appels",
    },
    {
      label: "Appels manqués aujourd'hui",
      value: missedRate,
      set: setMissedRate,
      min: 0,
      max: 60,
      step: 1,
      suffix: "%",
    },
    {
      label: "Valeur moyenne d'un client",
      value: clientValue,
      set: setClientValue,
      min: 20,
      max: 1500,
      step: 10,
      suffix: "€",
    },
    {
      label: "Taux de transformation d'un appel",
      value: conversion,
      set: setConversion,
      min: 5,
      max: 90,
      step: 1,
      suffix: "%",
    },
    {
      label: "Coût mensuel du standard actuel",
      value: staffCost,
      set: setStaffCost,
      min: 0,
      max: 5000,
      step: 50,
      suffix: "€",
    },
  ];

  return (
    <section id="roi" className="scroll-mt-24 bg-[#F1EEE3] py-24">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-12 px-6 sm:px-10 lg:px-20">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="flex max-w-2xl flex-col gap-4">
            <span className="font-mono text-[13px] uppercase tracking-[0.14em] text-[#56635C]">
              Calculateur
            </span>
            <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.025em] sm:text-5xl">
              Combien vous coûtent les{" "}
              <span className="rounded-2xl bg-accent px-3 py-0.5">appels manqués</span> ?
            </h2>
          </div>
          <p className="max-w-[380px] text-lg leading-relaxed text-[#56635C]">
            Déplacez les curseurs : l'estimation se met à jour instantanément, sur la base du
            forfait Pro.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[520px_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col justify-between gap-6 rounded-[28px] border border-border bg-card p-5 sm:p-8">
            {fields.map((field) => (
              <div key={field.label} className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <label className="text-base font-medium">{field.label}</label>
                  <span className="shrink-0 font-mono text-base font-medium">
                    {field.suffix === "€"
                      ? euro.format(field.value)
                      : `${field.value} ${field.suffix === "%" ? "%" : field.suffix}`}
                  </span>
                </div>
                <Slider
                  value={[field.value]}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  onValueChange={(v) => field.set(v[0] ?? field.value)}
                  aria-label={field.label}
                />
              </div>
            ))}
          </div>

          <div className="flex min-w-0 flex-col justify-between gap-5 rounded-[28px] bg-ink p-5 text-ink-foreground sm:p-9">
            <div className="flex flex-col gap-1">
              <p className="font-mono text-[13px] uppercase tracking-[0.14em] text-ink-foreground/60">
                Votre estimation mensuelle
              </p>
              <p className="font-display text-6xl font-extrabold leading-[1.05] tracking-[-0.04em] text-accent sm:text-[80px]">
                {euro.format(result.total)}
              </p>
              <p className="text-lg text-ink-foreground/75">d'impact potentiel estimé chaque mois</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Stat label="Appels aujourd'hui manqués" value={`${result.missed} / mois`} />
              <Stat label="Clients récupérés par l'IA" value={`${result.recovered} / mois`} />
              <Stat
                label="Chiffre d'affaires récupéré"
                value={euro.format(result.recoveredRevenue)}
              />
              <Stat label="Économie sur le standard" value={euro.format(result.savings)} />
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <span className="font-mono text-sm text-ink-foreground/60">
                Coût AlloClient (forfait Pro){" "}
                <span className="text-ink-foreground">− {euro.format(result.planCost)}</span>
              </span>
              <div className="flex flex-wrap items-center gap-5">
                <span className="flex items-baseline gap-2">
                  <TrendingUp className="h-4 w-4 text-accent" />
                  <span className="font-display text-3xl font-extrabold text-accent">
                    ×{result.roi}
                  </span>
                  <span className="text-xs text-ink-foreground/60">
                    retour sur
                    <br />
                    investissement
                  </span>
                </span>
                <span className="flex items-baseline gap-2">
                  <span className="font-display text-3xl font-extrabold text-accent">
                    {result.paybackDays} j
                  </span>
                  <span className="text-xs text-ink-foreground/60">
                    pour rentabiliser
                    <br />
                    l'abonnement
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
        <p className="text-sm text-[#56635C]">
          Simulation illustrative à partir de vos hypothèses, pas une mesure de performance ni une économie garantie. Elle ne comprend pas la ligne optionnelle, l'installation ou les autres coûts éventuels. Les exceptions restent traitées par un humain.
        </p>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-[#1E2B25] p-5">
      <span className="text-sm text-ink-foreground/60">{label}</span>
      <span className="font-display text-2xl font-bold">{value}</span>
    </div>
  );
}
