import { useMemo, useState } from "react";
import { BookOpenCheck, CheckCircle2, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import type { VoiceSkillAdmin, VoiceSkillSummary } from "@/lib/voice-skills.functions";

const purposeLabels: Record<string, string> = {
  cold_prospecting: "Prospection",
  public_prospecting: "Rappel demandé",
  standard: "Standard",
  onboarding_courtesy: "Onboarding",
};

type VoiceSkillCard = VoiceSkillSummary & { instructions?: string };

export function VoiceSkillsCatalog({
  skills,
  admin = false,
}: {
  skills: VoiceSkillCard[];
  admin?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [selectedPurpose, setSelectedPurpose] = useState("all");
  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr");
    return skills.filter((skill) =>
      (selectedPurpose === "all" || skill.purposes.includes(selectedPurpose)) &&
      (!term || [skill.title, skill.description, skill.id].some((part) =>
        part.toLocaleLowerCase("fr").includes(term))));
  }, [skills, search, selectedPurpose]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)}
            aria-label="Rechercher une compétence" placeholder="Rechercher une compétence…" />
        </div>
        {admin && (
          <select className="h-10 rounded-lg border bg-background px-3 text-sm"
            aria-label="Filtrer par parcours vocal"
            value={selectedPurpose} onChange={(event) => setSelectedPurpose(event.target.value)}>
            <option value="all">Tous les parcours</option>
            {Object.entries(purposeLabels).map(([value, label]) =>
              <option key={value} value={value}>{label}</option>)}
          </select>
        )}
        <span className="text-sm text-muted-foreground">{visible.length} compétence{visible.length > 1 ? "s" : ""}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {visible.map((skill) => (
          <article key={skill.id} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BookOpenCheck className="h-5 w-5 shrink-0 text-emerald-600" />
                  <h3 className="font-semibold leading-tight">{skill.title}</h3>
                </div>
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{skill.id}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${skill.enabled ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                {skill.enabled ? "Activé" : "Désactivé"}
              </span>
            </div>
            <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{skill.description}</p>
            <div className="flex flex-wrap gap-2">
              {skill.purposes.map((purpose) => (
                <span key={purpose} className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium">
                  {purposeLabels[purpose] ?? purpose}
                </span>
              ))}
            </div>
            {admin && skill.instructions && (
              <details className="rounded-lg border bg-secondary/40 p-3">
                <summary className="cursor-pointer text-xs font-semibold">Voir les instructions envoyées au moteur</summary>
                <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {skill.instructions}
                </p>
              </details>
            )}
            <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> Source GitHub</span>
              <span>Priorité {skill.priority}</span>
            </div>
          </article>
        ))}
      </div>
      {!visible.length && <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Aucune compétence ne correspond à votre recherche.</p>}
    </div>
  );
}
