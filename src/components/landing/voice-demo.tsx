import { Phone, PhoneOff, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { scenarios } from "@/lib/demo-data";

type Line = { speaker: "agent" | "client"; text: string };
type Phase = "idle" | "ringing" | "live" | "ended";

export function VoiceDemo() {
  const [scenarioId, setScenarioId] = useState(scenarios[0]!.id);
  const [phase, setPhase] = useState<Phase>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0]!;

  const clearAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (ticker.current) {
      clearInterval(ticker.current);
      ticker.current = null;
    }
  };

  useEffect(() => clearAll, []);

  const startCall = () => {
    clearAll();
    setLines([]);
    setSeconds(0);
    setPhase("ringing");

    timers.current.push(
      setTimeout(() => {
        setPhase("live");
        ticker.current = setInterval(() => setSeconds((s) => s + 1), 1000);

        let elapsed = 0;
        scenario.lines.forEach((line) => {
          elapsed += line.delayMs;
          timers.current.push(
            setTimeout(() => {
              setLines((prev) => [...prev, { speaker: line.speaker, text: line.text }]);
            }, elapsed),
          );
        });

        timers.current.push(
          setTimeout(() => {
            clearAll();
            setPhase("ended");
          }, elapsed + 1400),
        );
      }, 1600),
    );
  };

  const hangUp = () => {
    clearAll();
    setPhase(lines.length > 0 ? "ended" : "idle");
  };

  const reset = () => {
    clearAll();
    setLines([]);
    setSeconds(0);
    setPhase("idle");
  };

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <section id="demo" className="scroll-mt-24 bg-ink py-16 text-ink-foreground sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <Badge className="bg-signal text-signal-foreground hover:bg-signal">Démo interactive</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Écoutez un appel se dérouler</h2>
          <p className="mt-3 text-ink-foreground/70">
            Choisissez une situation, lancez l'appel et suivez la conversation en direct, exactement comme vos
            clients l'entendraient.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="space-y-3">
            {scenarios.map((item) => {
              const active = item.id === scenarioId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setScenarioId(item.id);
                    reset();
                  }}
                  className={cn(
                    "w-full rounded-2xl border p-4 text-left transition-colors",
                    active
                      ? "border-signal bg-white/10"
                      : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10",
                  )}
                >
                  <p className="font-display font-semibold">{item.label}</p>
                  <p className="mt-1 text-sm text-ink-foreground/65">{item.description}</p>
                </button>
              );
            })}
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-4 sm:p-6">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-white/10 pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "grid h-11 w-11 shrink-0 place-items-center rounded-full",
                    phase === "live" ? "bg-signal text-signal-foreground" : "bg-white/10",
                  )}
                >
                  <Phone className={cn("h-5 w-5", phase === "ringing" && "animate-bounce")} />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display font-semibold">Appel entrant · +33 6 42 18 90 21</p>
                  <p className="text-sm text-ink-foreground/60">
                    {phase === "idle" && "En attente de lancement"}
                    {phase === "ringing" && "Sonnerie…"}
                    {phase === "live" && `En cours · ${mmss}`}
                    {phase === "ended" && `Terminé · ${mmss}`}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                {phase === "live" || phase === "ringing" ? (
                  <Button variant="destructive" size="sm" onClick={hangUp}>
                    <PhoneOff className="mr-1.5 h-4 w-4" />
                    Raccrocher
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="bg-signal text-signal-foreground hover:bg-signal/90"
                    onClick={startCall}
                  >
                    <Phone className="mr-1.5 h-4 w-4" />
                    {phase === "ended" ? "Relancer" : "Lancer l'appel"}
                  </Button>
                )}
                {phase === "ended" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-ink-foreground hover:bg-white/10"
                    onClick={reset}
                    aria-label="Réinitialiser"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="mt-4 min-h-[320px] space-y-3">
              {lines.length === 0 && phase !== "live" ? (
                <p className="py-16 text-center text-sm text-ink-foreground/55">
                  {phase === "ringing"
                    ? "L'agent décroche en moins de deux sonneries…"
                    : "Lancez l'appel pour voir la conversation apparaître, ligne par ligne."}
                </p>
              ) : null}

              {lines.map((line, index) => (
                <div
                  key={`${line.speaker}-${index}`}
                  className={cn("flex", line.speaker === "agent" ? "justify-start" : "justify-end")}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                      line.speaker === "agent"
                        ? "rounded-tl-sm bg-signal/15 text-ink-foreground"
                        : "rounded-tr-sm bg-white/10 text-ink-foreground/90",
                    )}
                  >
                    <p className="mb-0.5 text-[11px] uppercase tracking-wide text-ink-foreground/50">
                      {line.speaker === "agent" ? "Agent IA" : "Client"}
                    </p>
                    {line.text}
                  </div>
                </div>
              ))}

              {phase === "live" ? (
                <div className="flex items-center gap-1.5 pl-1 pt-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-2 w-2 animate-pulse rounded-full bg-signal"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                  <span className="ml-2 text-xs text-ink-foreground/50">conversation en cours</span>
                </div>
              ) : null}

              {phase === "ended" ? (
                <div className="rounded-2xl border border-signal/40 bg-signal/10 p-4">
                  <p className="font-display text-sm font-semibold text-signal">Résultat de l'appel</p>
                  <p className="mt-1 text-sm text-ink-foreground/80">{scenario.result}</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
