import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, LockKeyhole, Sparkles } from "lucide-react";

import { VoiceSkillsCatalog } from "@/components/voice-skills-catalog";
import { listProspectionSkills } from "@/lib/voice-skills.functions";

/** Accessible uniquement dans /prospection, lorsque le workspace existe. */
export function ProspectionSkillsPanel() {
  const load = useServerFn(listProspectionSkills);
  const query = useQuery({ queryKey: ["prospection", "voice-skills"], queryFn: () => load() });
  const skills = query.data?.skills ?? [];

  return (
    <section className="space-y-5">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><Sparkles className="h-4 w-4" /> Agent de prospection</p>
        <h2 className="mt-1 font-display text-3xl font-bold text-slate-950">Skills de votre commerciale IA</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">
          Découvrez les compétences de conversation, de qualification, d'objections et de suivi
          commercial disponibles dans le moteur de prospection AlloClient.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm text-emerald-900 sm:flex-row sm:items-start">
        <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-bold">Bibliothèque enrichie depuis GitHub</p>
          <p className="mt-1 leading-relaxed text-emerald-800">
            Ces skills sont communs au moteur commercial. Ils ne sont pas modifiables individuellement depuis votre compte ;
            vos consignes spécifiques restent dans « Réglages IA ». Leur application lors d'un appel
            dépend du type d'agent et du raccordement de votre ligne.
          </p>
        </div>
      </div>

      {query.isPending ? (
        <p className="rounded-xl border bg-white p-5 text-sm text-slate-500">Chargement des compétences commerciales…</p>
      ) : query.isError ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <LockKeyhole className="h-4 w-4 shrink-0" />
          <span>Impossible d'accéder aux compétences Prospection : {String(query.error)}</span>
        </div>
      ) : (
        <VoiceSkillsCatalog skills={skills} />
      )}
    </section>
  );
}
