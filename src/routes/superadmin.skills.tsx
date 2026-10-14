import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, ExternalLink, ShieldCheck } from "lucide-react";

import { VoiceSkillsCatalog } from "@/components/voice-skills-catalog";
import { listSuperadminSkills, VOICE_SKILLS_GITHUB_URL } from "@/lib/voice-skills.functions";

export const Route = createFileRoute("/superadmin/skills")({
  head: () => ({ meta: [
    { title: "Bibliothèque de skills IA | AlloClient Superadmin" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: SuperadminSkillsPage,
});

function SuperadminSkillsPage() {
  const load = useServerFn(listSuperadminSkills);
  const query = useQuery({ queryKey: ["superadmin", "voice-skills"], queryFn: () => load() });
  const skills = query.data?.skills ?? [];
  const enabled = skills.filter((skill) => skill.enabled);
  const coldCount = enabled.filter((skill) => skill.purposes.includes("cold_prospecting")).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><BookOpenCheck className="h-6 w-6" /> Skills IA — moteur Deepgram</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Bibliothèque partagée avec la passerelle vocale AlloClient. Les skills sont versionnés sur GitHub
            et transmis au moteur selon le type d'appel. Leur activation s'effectue dans le fichier SKILL.md,
            puis via le déploiement OVH ; cet écran sert à les consulter et les auditer.
          </p>
        </div>
        <a href={VOICE_SKILLS_GITHUB_URL} target="_blank" rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm font-semibold hover:bg-secondary">
          Ajouter / modifier sur GitHub <ExternalLink className="h-4 w-4" />
        </a>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Skills répertoriés</p><p className="mt-1 text-2xl font-bold">{skills.length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Skills activés dans le catalogue</p><p className="mt-1 text-2xl font-bold">{enabled.length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Utilisables en prospection</p><p className="mt-1 text-2xl font-bold">{coldCount}</p></div>
      </div>
      <div className="flex items-start gap-2 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <span>Isolation des parcours : les comptes utilisant uniquement le Standard ne voient pas la bibliothèque commerciale. Les skills ne donnent pas accès à de nouveaux outils métier.</span>
      </div>
      {query.isPending
        ? <p className="text-sm text-muted-foreground">Chargement des skills GitHub…</p>
        : query.isError
          ? <p role="alert" className="text-sm text-destructive">Impossible de charger les skills : {String(query.error)}</p>
          : <VoiceSkillsCatalog admin skills={skills} />}
    </div>
  );
}
