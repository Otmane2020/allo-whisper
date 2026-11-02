import { createServerFn } from "@tanstack/react-start";

import { requireApprovedProspection } from "@/integrations/supabase/customer-access-middleware";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";

export type VoiceSkillSummary = {
  id: string;
  title: string;
  description: string;
  priority: number;
  enabled: boolean;
  purposes: string[];
};
export type VoiceSkillAdmin = VoiceSkillSummary & { instructions: string };
export const VOICE_SKILLS_GITHUB_URL =
  "https://github.com/Otmane2020/allo-whisper/tree/main/voice-gateway/skills";

/** Le superadmin peut auditer tous les skills, y compris ceux du Standard. */
export const listSuperadminSkills = createServerFn({ method: "GET" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { readVoiceSkillsCatalog } = await import("./voice-skills-catalog.server");
    return { skills: readVoiceSkillsCatalog() as VoiceSkillAdmin[] };
  });

/**
 * Aucun skill métier du Standard ou de l'onboarding n'est exposé aux clients
 * Prospection. Un espace Prospection détenu par le compte est obligatoire ;
 * les comptes Standard seuls ne peuvent pas utiliser cet endpoint.
 */
export const listProspectionSkills = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .handler(async ({ context }) => {
    const { data: workspace, error } = await context.supabase
      .from("prospection_workspaces")
      .select("id")
      .eq("owner_id", context.userId)
      .maybeSingle();

    if (error) throw new Error("Impossible de vérifier l'accès Prospection.");
    if (!workspace) throw new Error("Accès réservé aux comptes disposant d'un espace Prospection.");

    const { readVoiceSkillsCatalog } = await import("./voice-skills-catalog.server");
    const skills = readVoiceSkillsCatalog()
      .filter((skill) => skill.enabled && skill.purposes.includes("cold_prospecting"))
      .map(({ id, title, description, priority, enabled, purposes }) =>
        ({ id, title, description, priority, enabled, purposes }));
    return { skills: skills as VoiceSkillSummary[] };
  });
