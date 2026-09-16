import { createFileRoute, Link } from "@tanstack/react-router";
import { PhoneCall, PhoneOff, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAgentConfig } from "@/hooks/use-agent-config";
import { type AgentConfig, type AgentIntent, formatDuration } from "@/lib/demo-data";

export const Route = createFileRoute("/dashboard/mode-test")({
  head: () => ({
    meta: [
      { title: "Mode test de l'agent — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Simulez un appel en direct pour valider les réponses de votre agent face aux intentions configurées.",
      },
      { property: "og:title", content: "Mode test de l'agent — Espace client AlloClient" },
      {
        property: "og:description",
        content: "Testez les intentions, le persona et le comportement hors horaires avant la mise en ligne.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TestModePage,
});

interface Line {
  id: string;
  speaker: "client" | "agent";
  text: string;
  intent?: string | undefined;
  action?: string | undefined;
}

function politePrefix(config: AgentConfig) {
  if (config.politeness === "Tutoiement") return "";
  if (config.politeness === "Vouvoiement formel") return "Je vous prie de m'excuser pour l'attente. ";
  return "";
}

function tonePrefix(config: AgentConfig) {
  switch (config.tone) {
    case "Chaleureux":
      return "Avec plaisir ! ";
    case "Direct":
      return "";
    case "Rassurant":
      return "Ne vous inquiétez pas, ";
    default:
      return "Bien sûr. ";
  }
}

function matchIntent(config: AgentConfig, text: string): AgentIntent | undefined {
  const normalized = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return config.intents
    .filter((intent) => intent.enabled)
    .find((intent) =>
      intent.keywords.some((keyword) => {
        const k = keyword
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return k.length > 0 && normalized.includes(k);
      }),
    );
}

function isOpenNow(config: AgentConfig) {
  const now = new Date();
  const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const today = config.hours.find((h) => h.day === days[now.getDay()]);
  if (!today || !today.open) return false;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const toMinutes = (value: string) => {
    const [h, m] = value.split(":");
    return Number(h ?? 0) * 60 + Number(m ?? 0);
  };
  return minutes >= toMinutes(today.from) && minutes <= toMinutes(today.to);
}

function TestModePage() {
  const { config } = useAgentConfig();
  const [live, setLive] = useState(false);
  const [forceClosed, setForceClosed] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const closed = forceClosed || !isOpenNow(config);

  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [live]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lines]);

  const start = () => {
    setLive(true);
    setSeconds(0);
    const opening = closed
      ? config.afterHoursMode === "transfert"
        ? `${config.afterHoursMessage} Je vous transfère au ${config.afterHoursNumber}.`
        : config.afterHoursMode === "message"
          ? `${config.afterHoursMessage} Je note votre demande et un conseiller vous rappellera dès l'ouverture.`
          : config.afterHoursMessage
      : config.greeting;
    setLines([
      {
        id: `l-${Date.now()}`,
        speaker: "agent",
        text: opening,
        intent: closed ? "Hors horaires" : "Accueil",
        action: closed
          ? config.afterHoursMode === "transfert"
            ? `Transfert vers ${config.afterHoursNumber}`
            : config.afterHoursMode === "message"
              ? "Message pris et rappel programmé"
              : "Répondeur IA actif"
          : undefined,
      },
    ]);
  };

  const send = (text: string) => {
    const content = text.trim();
    if (!content || !live) return;
    setDraft("");
    const intent = matchIntent(config, content);
    const answer = intent
      ? `${tonePrefix(config)}${intent.reply}${
          intent.transferNumber ? ` Je vous transfère au ${intent.transferNumber}.` : ""
        }`
      : `${politePrefix(config)}Je n'ai pas d'intention configurée pour cette demande. Je note votre question et je la transmets à un conseiller.`;

    setLines((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, speaker: "client", text: content },
      {
        id: `a-${Date.now() + 1}`,
        speaker: "agent",
        text: answer,
        intent: intent ? intent.name : "Aucune intention reconnue",
        action: intent ? intent.action : "Message transmis au conseiller",
      },
    ]);
  };

  const suggestions = config.intents
    .filter((i) => i.enabled && i.keywords.length > 0)
    .slice(0, 4)
    .map((i) => ({ id: i.id, label: i.name, phrase: `Bonjour, c'est au sujet de ${i.keywords[0]}.` }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Mode test</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Simulez un appel en direct et vérifiez les réponses de {config.agentName} face à vos intentions.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {live ? (
            <Button variant="destructive" size="sm" onClick={() => setLive(false)}>
              <PhoneOff className="mr-2 h-4 w-4" /> Raccrocher
            </Button>
          ) : (
            <Button size="sm" onClick={start}>
              <PhoneCall className="mr-2 h-4 w-4" /> Lancer l'appel test
            </Button>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/agent">Modifier la configuration</Link>
          </Button>
        </div>
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b pb-3">
            <p className="truncate text-sm font-medium">
              {live ? "Appel en cours" : "Appel terminé"} · {config.companyName}
            </p>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{formatDuration(seconds)}</span>
          </div>

          <div className="mt-4 max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {lines.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Lancez l'appel test, puis écrivez ce que dirait le client pour voir la réponse de l'agent.
              </p>
            ) : (
              lines.map((line) => (
                <div
                  key={line.id}
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                    line.speaker === "agent" ? "bg-secondary" : "ml-auto bg-primary text-primary-foreground"
                  }`}
                >
                  <p>{line.text}</p>
                  {line.intent ? (
                    <p
                      className={`mt-2 text-xs ${
                        line.speaker === "agent" ? "text-muted-foreground" : "text-primary-foreground/80"
                      }`}
                    >
                      Intention : {line.intent}
                      {line.action ? ` · ${line.action}` : ""}
                    </p>
                  ) : null}
                </div>
              ))
            )}
            <div ref={endRef} />
          </div>

          <form
            className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <Input
              value={draft}
              disabled={!live}
              placeholder={live ? "Ce que dit le client…" : "Lancez d'abord l'appel test"}
              aria-label="Message du client"
              onChange={(e) => setDraft(e.target.value)}
            />
            <Button type="submit" disabled={!live || draft.trim().length === 0}>
              <Send className="h-4 w-4" />
              <span className="sr-only">Envoyer</span>
            </Button>
          </form>

          {suggestions.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <Button
                  key={s.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!live}
                  onClick={() => send(s.phrase)}
                >
                  <Sparkles className="mr-2 h-3.5 w-3.5" /> {s.label}
                </Button>
              ))}
            </div>
          ) : null}
        </section>

        <aside className="space-y-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Conditions du test</h2>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Simuler un appel hors horaires</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Applique le comportement choisi : {config.afterHoursMode === "repondeur" && "répondeur IA"}
                  {config.afterHoursMode === "message" && "prise de message"}
                  {config.afterHoursMode === "transfert" && "transfert vers un numéro"}.
                </p>
              </div>
              <Switch
                checked={forceClosed}
                onCheckedChange={setForceClosed}
                aria-label="Simuler un appel hors horaires"
                className="shrink-0"
              />
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Ton</dt>
                <dd className="font-medium">{config.tone}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Politesse</dt>
                <dd className="font-medium">{config.politeness}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Débit</dt>
                <dd className="font-medium">{config.speed.toFixed(2)}×</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Boutique ouverte</dt>
                <dd className="font-medium">{closed ? "Non" : "Oui"}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Intentions actives</h2>
            <ul className="mt-3 space-y-3">
              {config.intents.filter((i) => i.enabled).length === 0 ? (
                <li className="text-sm text-muted-foreground">
                  Aucune intention active. Ajoutez-en dans la configuration.
                </li>
              ) : (
                config.intents
                  .filter((i) => i.enabled)
                  .map((intent) => (
                    <li key={intent.id} className="rounded-xl border p-3">
                      <p className="text-sm font-medium">{intent.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{intent.keywords.join(" · ")}</p>
                    </li>
                  ))
              )}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
