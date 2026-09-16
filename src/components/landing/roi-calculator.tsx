import { useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { plans } from "@/lib/demo-data";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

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
    { label: "Appels reçus par mois", value: callsPerMonth, set: setCallsPerMonth, min: 50, max: 3000, step: 10, suffix: "appels" },
    { label: "Appels manqués aujourd'hui", value: missedRate, set: setMissedRate, min: 0, max: 60, step: 1, suffix: "%" },
    { label: "Valeur moyenne d'un client", value: clientValue, set: setClientValue, min: 20, max: 1500, step: 10, suffix: "€" },
    { label: "Taux de transformation d'un appel", value: conversion, set: setConversion, min: 5, max: 90, step: 1, suffix: "%" },
    { label: "Coût mensuel du standard actuel", value: staffCost, set: setStaffCost, min: 0, max: 5000, step: 50, suffix: "€" },
  ];

  return (
    <section id="roi" className="scroll-mt-24 bg-secondary/50 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <Badge variant="secondary" className="bg-accent text-accent-foreground">
            Calculateur
          </Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Combien vous coûtent les appels manqués ?</h2>
          <p className="mt-3 text-muted-foreground">
            Déplacez les curseurs : l'estimation se met à jour instantanément, sur la base de l'offre Pro.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6 rounded-3xl border bg-card p-5 shadow-sm sm:p-7">
            {fields.map((field) => (
              <div key={field.label}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                  <label className="truncate text-sm font-medium">{field.label}</label>
                  <span className="shrink-0 font-display text-base font-bold text-primary">
                    {field.suffix === "€"
                      ? euro.format(field.value)
                      : `${field.value} ${field.suffix === "%" ? "%" : field.suffix}`}
                  </span>
                </div>
                <Slider
                  className="mt-3"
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

          <div className="rounded-3xl bg-ink p-6 text-ink-foreground shadow-lg">
            <div className="flex items-center gap-2 text-signal">
              <TrendingUp className="h-5 w-5" />
              <p className="font-display text-sm font-semibold uppercase tracking-wide">Votre estimation mensuelle</p>
            </div>

            <p className="mt-5 font-display text-4xl font-bold">{euro.format(result.total)}</p>
            <p className="text-sm text-ink-foreground/65">de gain net estimé chaque mois</p>

            <dl className="mt-6 space-y-3 border-t border-white/10 pt-5 text-sm">
              <Row label="Appels aujourd'hui manqués" value={`${result.missed} / mois`} />
              <Row label="Clients récupérés par l'IA" value={`${result.recovered} / mois`} />
              <Row label="Chiffre d'affaires récupéré" value={euro.format(result.recoveredRevenue)} />
              <Row label="Économie sur le standard" value={euro.format(result.savings)} />
              <Row label="Coût AlloClient (Pro)" value={`− ${euro.format(result.planCost)}`} />
            </dl>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 p-4">
                <p className="font-display text-2xl font-bold text-signal">×{result.roi}</p>
                <p className="text-xs text-ink-foreground/65">retour sur investissement</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-4">
                <p className="font-display text-2xl font-bold text-signal">{result.paybackDays} j</p>
                <p className="text-xs text-ink-foreground/65">pour rentabiliser l'abonnement</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-ink-foreground/50">
              Estimation indicative calculée à partir des valeurs que vous saisissez.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
      <dt className="truncate text-ink-foreground/65">{label}</dt>
      <dd className="shrink-0 font-medium">{value}</dd>
    </div>
  );
}
