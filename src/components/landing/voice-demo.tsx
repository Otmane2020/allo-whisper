import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  MessageSquare,
  Package,
  PhoneCall,
  PhoneOff,
  Search,
  Truck,
  UserCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  type DemoScenario,
  type DemoStepKind,
  formatDay,
  formatEuro,
  getOrder,
  orderStatusLabels,
  scenarios,
} from "@/lib/demo-data";

type CallState = "idle" | "ringing" | "live" | "ended";

const stepIcons: Record<DemoStepKind, typeof Search> = {
  identification: UserCheck,
  recherche: Search,
  transporteur: Truck,
  action: MessageSquare,
  resume: Check,
};

const firstScenario = scenarios[0]!;

export function VoiceDemo() {
  const [scenario, setScenario] = useState<DemoScenario>(firstScenario);
  const [state, setState] = useState<CallState>("idle");
  const [visibleLines, setVisibleLines] = useState(0);
  const [visibleSteps, setVisibleSteps] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  const order = getOrder(scenario.orderId);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (ticker.current) {
      clearInterval(ticker.current);
      ticker.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const reset = (next?: DemoScenario) => {
    clearTimers();
    setState("idle");
    setVisibleLines(0);
    setVisibleSteps(0);
    setSeconds(0);
    if (next) setScenario(next);
  };

  const start = () => {
    clearTimers();
    setVisibleLines(0);
    setVisibleSteps(0);
    setSeconds(0);
    setState("ringing");

    timers.current.push(
      setTimeout(() => {
        setState("live");
        ticker.current = setInterval(() => setSeconds((s) => s + 1), 1000);

        scenario.lines.forEach((line, index) => {
          timers.current.push(setTimeout(() => setVisibleLines(index + 1), line.delayMs));
        });

        const last = scenario.lines[scenario.lines.length - 1];
        const total = last ? last.delayMs + 2600 : 4000;

        scenario.steps.forEach((_, index) => {
          timers.current.push(
            setTimeout(() => setVisibleSteps(index + 1), Math.round((total / scenario.steps.length) * (index + 0.7))),
          );
        });

        timers.current.push(
          setTimeout(() => {
            setState("ended");
            setVisibleSteps(scenario.steps.length);
            if (ticker.current) {
              clearInterval(ticker.current);
              ticker.current = null;
            }
          }, total),
        );
      }, 1800),
    );
  };

  const timer = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <section id="demo" className="scroll-mt-24 bg-ink py-16 text-ink-foreground sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Badge className="bg-signal text-signal-foreground hover:bg-signal">Démonstration complète</Badge>
        <h2 className="mt-4 max-w-2xl text-3xl font-bold sm:text-4xl">
          Appel → commande retrouvée → réponse → SMS → résumé
        </h2>
        <p className="mt-3 max-w-2xl text-ink-foreground/70">
          Choisissez une situation réelle de boutique en ligne et suivez toute la chaîne : l'agent identifie le client,
          ouvre sa commande, interroge le transporteur, déclenche l'action et enregistre le résumé.
        </p>

        <div className="mt-8 grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)_300px]">
          {/* Scénarios */}
          <div className="space-y-2.5">
            {scenarios.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => reset(item)}
                className={cn(
                  "w-full rounded-2xl border p-4 text-left transition-colors",
                  scenario.id === item.id
                    ? "border-signal bg-white/10"
                    : "border-white/10 bg-white/5 hover:border-white/25",
                )}
              >
                <p className="font-display text-sm font-semibold">{item.label}</p>
                <p className="mt-1 text-xs text-ink-foreground/65">{item.description}</p>
              </button>
            ))}
          </div>

          {/* Appel */}
          <div className="flex min-h-[28rem] flex-col rounded-3xl border border-white/10 bg-white/5 p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-white/10 pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "grid h-11 w-11 shrink-0 place-items-center rounded-full",
                    state === "live" ? "bg-signal text-signal-foreground" : "bg-white/10",
                  )}
                >
                  <PhoneCall className={cn("h-5 w-5", state === "ringing" && "animate-pulse")} />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display font-semibold">
                    {order ? `Appel entrant · ${order.phone}` : "Appel entrant"}
                  </p>
                  <p className="truncate text-xs text-ink-foreground/65">
                    {state === "idle" && "En attente de lancement"}
                    {state === "ringing" && "Sonnerie…"}
                    {state === "live" && `En cours · ${timer}`}
                    {state === "ended" && `Appel terminé · ${timer}`}
                  </p>
                </div>
              </div>

              {state === "idle" || state === "ended" ? (
                <Button
                  size="sm"
                  onClick={start}
                  className="shrink-0 bg-signal text-signal-foreground hover:bg-signal/90"
                >
                  <PhoneCall className="mr-2 h-4 w-4" />
                  {state === "ended" ? "Rejouer" : "Lancer l'appel"}
                </Button>
              ) : (
                <Button size="sm" variant="destructive" className="shrink-0" onClick={() => reset()}>
                  <PhoneOff className="mr-2 h-4 w-4" /> Raccrocher
                </Button>
              )}
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {visibleLines === 0 ? (
                <p className="py-16 text-center text-sm text-ink-foreground/50">
                  Lancez l'appel pour voir la conversation et les actions se dérouler.
                </p>
              ) : (
                scenario.lines.slice(0, visibleLines).map((line, index) => (
                  <div
                    key={`${scenario.id}-${index}`}
                    className={cn("flex", line.speaker === "agent" ? "justify-start" : "justify-end")}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                        line.speaker === "agent"
                          ? "rounded-tl-sm bg-white/10"
                          : "rounded-tr-sm bg-signal text-signal-foreground",
                      )}
                    >
                      <p className="text-[10px] uppercase tracking-wide opacity-70">
                        {line.speaker === "agent" ? "Agent AlloClient" : "Client"}
                      </p>
                      <p className="mt-0.5">{line.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {state === "ended" ? (
              <div className="mt-4 rounded-2xl border border-signal/40 bg-signal/10 p-4">
                <p className="text-sm">{scenario.result}</p>
                <Button asChild size="sm" variant="secondary" className="mt-3">
                  <Link to="/dashboard/appels" search={{ appel: scenario.callId }}>
                    Voir ce résumé dans le tableau de bord
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            ) : null}
          </div>

          {/* Fiche commande et étapes */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="flex items-center gap-2 font-display text-sm font-semibold">
                <Package className="h-4 w-4 text-signal" /> Fiche commande
              </p>
              {order && visibleSteps >= 2 ? (
                <dl className="mt-3 space-y-1.5 text-xs">
                  <Row label="Boutique" value={`${order.shop} · ${order.reference}`} />
                  <Row label="Client" value={`${order.customer}, ${order.city}`} />
                  <Row label="Articles" value={order.items.map((i) => i.label).join(", ")} />
                  <Row label="Montant" value={formatEuro(order.total)} />
                  <Row label="Transporteur" value={`${order.carrier} · ${order.tracking}`} />
                  <Row label="Statut" value={orderStatusLabels[order.status]} />
                  <Row label="Date promise" value={formatDay(order.promisedDate)} />
                  {order.newDate ? <Row label="Nouvelle date" value={formatDay(order.newDate)} /> : null}
                </dl>
              ) : (
                <p className="mt-3 text-xs text-ink-foreground/50">
                  La commande s'affiche dès que l'agent l'a retrouvée dans la boutique.
                </p>
              )}
            </div>

            <ol className="space-y-2">
              {scenario.steps.map((step, index) => {
                const done = visibleSteps > index;
                const Icon = stepIcons[step.kind];
                return (
                  <li
                    key={`${scenario.id}-${step.kind}`}
                    className={cn(
                      "rounded-xl border p-3 transition-colors",
                      done ? "border-signal/50 bg-signal/10" : "border-white/10 bg-white/5 opacity-55",
                    )}
                  >
                    <p className="flex items-center gap-2 text-xs font-semibold">
                      <Icon className={cn("h-3.5 w-3.5 shrink-0", done && "text-signal")} />
                      <span className="min-w-0 truncate">{step.label}</span>
                    </p>
                    <p className="mt-1 text-xs text-ink-foreground/65">{step.detail}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-2">
      <dt className="text-ink-foreground/55">{label}</dt>
      <dd className="min-w-0">{value}</dd>
    </div>
  );
}
