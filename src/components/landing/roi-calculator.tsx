import { useMemo, useState } from "react";
import { Clock3, PhoneCall, TrendingUp } from "lucide-react";
import { Slider } from "@/components/ui/slider";

export function RoiCalculator() {
  const [calls, setCalls] = useState(420);
  const [missedPercent, setMissedPercent] = useState(22);
  const [handledPercent, setHandledPercent] = useState(65);
  const [minutesPerCall, setMinutesPerCall] = useState(4);
  const result = useMemo(() => {
    const missed = Math.round(calls * missedPercent / 100);
    const recoverable = Math.round(missed * handledPercent / 100);
    const hours = Math.round(recoverable * minutesPerCall / 60);
    return { missed, recoverable, hours };
  }, [calls, missedPercent, handledPercent, minutesPerCall]);

  const fields = [
    { label: "Appels reçus par mois", value: calls, set: setCalls, min: 50, max: 3000, step: 10, suffix: "appels" },
    { label: "Part des appels manqués", value: missedPercent, set: setMissedPercent, min: 0, max: 60, step: 1, suffix: "%" },
    { label: "Appels potentiellement pris en charge", value: handledPercent, set: setHandledPercent, min: 10, max: 90, step: 5, suffix: "%" },
    { label: "Temps moyen par appel", value: minutesPerCall, set: setMinutesPerCall, min: 1, max: 15, step: 1, suffix: "min" },
  ];

  return (
    <section id="roi" className="scroll-mt-24 bg-[#F1EEE3] py-20">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-6 sm:px-10 lg:grid-cols-[1fr_1fr] lg:px-20">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-[#56635C]">Simulateur d'appels</span>
          <h2 className="mt-5 font-display text-4xl font-bold leading-tight sm:text-5xl">
            Combien d'appels pourriez-vous récupérer ?
          </h2>
          <p className="mt-4 max-w-lg text-[#56635C]">Estimez votre volume à traiter. Un devis adapté à votre activité sera préparé après qualification du besoin.</p>
          <div className="mt-7 space-y-6 rounded-3xl border bg-card p-6">
            {fields.map((field) => (
              <div key={field.label}>
                <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                  <span className="font-medium">{field.label}</span>
                  <span className="font-semibold tabular-nums">{field.value} {field.suffix}</span>
                </div>
                <Slider value={[field.value]} min={field.min} max={field.max} step={field.step}
                  onValueChange={(values) => field.set(values[0] ?? field.value)} aria-label={field.label} />
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col justify-center rounded-3xl bg-ink p-7 text-ink-foreground sm:p-10">
          <TrendingUp className="h-8 w-8 text-accent" />
          <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-ink-foreground/60">Opportunités mensuelles estimées</p>
          <p className="mt-2 font-display text-6xl font-extrabold text-accent">{result.recoverable}</p>
          <p className="mt-2 text-lg text-ink-foreground/80">appels potentiellement récupérés</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/10 p-5">
              <PhoneCall className="h-5 w-5 text-accent" />
              <p className="mt-3 font-display text-2xl font-bold">{result.missed}</p>
              <p className="mt-1 text-xs text-ink-foreground/70">Appels manqués estimés</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-5">
              <Clock3 className="h-5 w-5 text-accent" />
              <p className="mt-3 font-display text-2xl font-bold">{result.hours} h</p>
              <p className="mt-1 text-xs text-ink-foreground/70">Temps de traitement correspondant</p>
            </div>
          </div>
          <p className="mt-7 text-xs leading-relaxed text-ink-foreground/60">Estimation illustrative fondée sur vos hypothèses ; les résultats réels dépendent des appels, de vos processus et des intégrations actives. Ce calcul n'est ni une garantie ni un prix.</p>
        </div>
      </div>
    </section>
  );
}
