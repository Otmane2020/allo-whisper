import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { audioSamples } from "@/lib/demo-data";

export function AudioSamples() {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (ticker.current) clearInterval(ticker.current);
    ticker.current = null;
    setPlayingId(null);
    setProgress(0);
  };

  useEffect(() => () => { if (ticker.current) clearInterval(ticker.current); }, []);

  const toggle = (id: string, durationSec: number) => {
    if (playingId === id) {
      stop();
      return;
    }
    if (ticker.current) clearInterval(ticker.current);
    setPlayingId(id);
    setProgress(0);
    const stepMs = 100;
    const increment = 100 / ((durationSec * 1000) / stepMs);
    ticker.current = setInterval(() => {
      setProgress((p) => {
        if (p + increment >= 100) {
          if (ticker.current) clearInterval(ticker.current);
          ticker.current = null;
          setPlayingId(null);
          return 0;
        }
        return p + increment;
      });
    }, stepMs);
  };

  return (
    <section id="voix" className="scroll-mt-24 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <Badge variant="secondary">Échantillons de voix</Badge>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">Choisissez la voix de votre entreprise</h2>
          <p className="mt-3 text-muted-foreground">
            Quatre timbres, deux langues, un débit réglable. Lancez un extrait pour voir la transcription défiler.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {audioSamples.map((sample) => {
            const active = playingId === sample.id;
            const played = active ? progress : 0;
            return (
              <article key={sample.id} className="rounded-2xl border bg-card p-5 shadow-sm">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggle(sample.id, sample.durationSec)}
                    aria-label={active ? `Arrêter l'extrait ${sample.voice}` : `Écouter l'extrait ${sample.voice}`}
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105"
                  >
                    {active ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                  </button>
                  <div className="min-w-0">
                    <p className="truncate font-display font-semibold">
                      {sample.voice} · {sample.language}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">{sample.tone}</p>
                  </div>
                </div>

                <div className="mt-4 flex h-14 items-end gap-[3px]" aria-hidden>
                  {sample.waveform.map((height, index) => {
                    const reached = (index / sample.waveform.length) * 100 <= played;
                    return (
                      <span
                        key={index}
                        style={{ height: `${Math.max(12, height)}%` }}
                        className={cn(
                          "flex-1 rounded-full transition-colors",
                          reached ? "bg-primary" : "bg-muted",
                          active && reached && "animate-pulse",
                        )}
                      />
                    );
                  })}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  <span className={cn(active && "text-foreground")}>« {sample.transcript} »</span>
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {active ? `Lecture ${Math.round((played / 100) * sample.durationSec)}s` : `Durée ${sample.durationSec}s`}{" "}
                  · aperçu simulé
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
