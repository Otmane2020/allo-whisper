import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BadgeCheck, Globe, Loader2, PhoneCall, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAgentConfig } from "@/hooks/use-agent-config";
import { type SiteProfile, analyzeWebsite } from "@/lib/onboarding.functions";
import { createDefaultAgentConfig, intentTemplates } from "@/lib/demo-data";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Créez votre agent en 2 minutes — AlloClient" },
      {
        name: "description",
        content:
          "Indiquez l'adresse de votre boutique : AlloClient analyse votre site et prépare votre agent téléphonique IA, prêt à tester.",
      },
      { property: "og:title", content: "Créez votre agent en 2 minutes — AlloClient" },
      {
        property: "og:description",
        content: "Analyse automatique de votre boutique et agent téléphonique IA pré-configuré.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingPage,
});

type Step = "url" | "analyse" | "apercu";

function OnboardingPage() {
  const navigate = useNavigate();
  const { replace } = useAgentConfig();
  const analyze = useServerFn(analyzeWebsite);

  const [step, setStep] = useState<Step>("url");
  const [url, setUrl] = useState("");
  const [profile, setProfile] = useState<SiteProfile | null>(null);
  const [progress, setProgress] = useState("");

  const run = async () => {
    if (url.trim().length < 3) {
      toast.error("Indiquez l'adresse de votre boutique.");
      return;
    }
    setStep("analyse");
    setProgress("Ouverture de votre site…");
    const ticks = [
      "Lecture de la page d'accueil…",
      "Repérage des informations de contact…",
      "Préparation des réponses de l'agent…",
    ];
    let index = 0;
    const timer = window.setInterval(() => {
      setProgress(ticks[index] ?? ticks[ticks.length - 1]!);
      index += 1;
    }, 1400);

    try {
      const result = await analyze({ data: { url } });
      if (!result.ok || !result.profile) {
        toast.error(result.message || "Analyse impossible.");
        setStep("url");
        return;
      }
      if (result.message) toast.info(result.message);
      setProfile(result.profile);
      setStep("apercu");
    } catch {
      toast.error("Analyse impossible pour le moment. Réessayez dans un instant.");
      setStep("url");
    } finally {
      window.clearInterval(timer);
    }
  };

  const createAgent = async () => {
    if (!profile) return;
    const base = createDefaultAgentConfig();
    try {
      await replace({
        ...base,
        agentName: profile.agentName,
        companyName: profile.companyName,
        greeting: profile.greeting,
        returnPolicy: profile.returnPolicy,
        knowledge:
          profile.knowledge.length > 0
            ? profile.knowledge.map((entry, i) => ({ id: `k-onb-${i}`, ...entry }))
            : base.knowledge,
        intents:
          profile.intents.length > 0
            ? profile.intents.map((intent, i) => ({
                id: `int-onb-${i}`,
                kind: "personnalise" as const,
                enabled: true,
                ...intent,
              }))
            : intentTemplates.map((template) => ({
                ...template,
                keywords: [...template.keywords],
              })),
      });
    } catch {
      toast.error("Impossible d'enregistrer l'agent sur le serveur.");
      return;
    }
    toast.success("Votre agent est prêt. Lancez un appel test pour l'écouter.");
    void navigate({ to: "/dashboard/mode-test" });
  };

  return (
    <div className="min-h-screen bg-secondary/40">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link to="/" className="inline-flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <PhoneCall className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-bold">AlloClient</span>
        </Link>

        {step === "url" ? (
          <section className="mt-8 rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              Créez votre agent à partir de votre boutique
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Indiquez l'adresse de votre site : nous le lisons et préparons l'accueil, les
              questions fréquentes et les réponses de votre agent téléphonique.
            </p>

            <form
              className="mt-6 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run();
              }}
            >
              <label htmlFor="site" className="text-sm font-medium">
                Adresse de votre boutique
              </label>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-xl border bg-background px-3">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <Input
                  id="site"
                  value={url}
                  placeholder="maboutique.fr"
                  className="border-0 px-0 shadow-none focus-visible:ring-0"
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>
              <Button type="submit" size="lg" className="w-full">
                Analyser ma boutique <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>

            <p className="mt-4 text-xs text-muted-foreground">
              Aucune modification n'est faite sur votre site : nous lisons uniquement les pages
              publiques.
            </p>
          </section>
        ) : null}

        {step === "analyse" ? (
          <section className="mt-8 rounded-3xl border bg-card p-8 text-center shadow-sm">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <h1 className="mt-4 font-display text-xl font-semibold">Analyse de votre boutique</h1>
            <p className="mt-2 text-sm text-muted-foreground">{progress}</p>
          </section>
        ) : null}

        {step === "apercu" && profile ? (
          <section className="mt-8 space-y-5">
            <div className="overflow-hidden rounded-3xl border bg-card shadow-sm">
              <div className="h-24 bg-gradient-to-r from-primary/80 to-primary" />
              <div className="px-6 pb-6">
                <div className="-mt-10 grid h-20 w-20 place-items-center rounded-full border-4 border-card bg-secondary text-2xl font-bold">
                  {profile.agentName.slice(0, 1).toUpperCase()}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <h1 className="font-display text-2xl font-bold">{profile.agentName}</h1>
                  <BadgeCheck className="h-5 w-5 text-primary" />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {profile.tagline} — {profile.companyName}
                </p>

                <ul className="mt-4 space-y-2">
                  {profile.capabilities.map((capability) => (
                    <li key={capability} className="flex items-center gap-2 text-sm">
                      <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                      {capability}
                    </li>
                  ))}
                </ul>

                <div className="mt-5 space-y-3">
                  <div>
                    <label htmlFor="agentName" className="text-sm font-medium">
                      Prénom de l'agent
                    </label>
                    <Input
                      id="agentName"
                      className="mt-1.5"
                      value={profile.agentName}
                      onChange={(e) => setProfile({ ...profile, agentName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="greeting" className="text-sm font-medium">
                      Phrase d'accueil
                    </label>
                    <Textarea
                      id="greeting"
                      rows={3}
                      className="mt-1.5"
                      value={profile.greeting}
                      onChange={(e) => setProfile({ ...profile, greeting: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>

            {profile.intents.length > 0 ? (
              <div className="rounded-3xl border bg-card p-6 shadow-sm">
                <h2 className="font-display text-lg font-semibold">
                  Ce que votre agent saura traiter
                </h2>
                <ul className="mt-3 space-y-3">
                  {profile.intents.map((intent) => (
                    <li key={intent.name} className="rounded-xl border p-3">
                      <p className="text-sm font-medium">{intent.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{intent.reply}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Mots-clés : {intent.keywords.join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {profile.knowledge.length > 0 ? (
              <div className="rounded-3xl border bg-card p-6 shadow-sm">
                <h2 className="font-display text-lg font-semibold">
                  Questions fréquentes détectées
                </h2>
                <ul className="mt-3 space-y-3">
                  {profile.knowledge.map((entry) => (
                    <li key={entry.question} className="rounded-xl border p-3">
                      <p className="text-sm font-medium">{entry.question}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{entry.answer}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Button size="lg" onClick={createAgent}>
                Créer mon agent et le tester <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => setStep("url")}>
                Analyser une autre adresse
              </Button>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
