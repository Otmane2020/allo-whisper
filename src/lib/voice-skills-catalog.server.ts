/**
 * Lecture du catalogue directement depuis les SKILL.md versionnés dans GitHub.
 * Le bundler inclut ces sources Markdown côté serveur (aucun GitHub token,
 * appel réseau ni duplication de manifeste).
 */
export type VoiceSkillRecord = {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  purposes: string[];
  priority: number;
  instructions: string;
};

const rawSkills = import.meta.glob("../../voice-gateway/skills/*/SKILL.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const allowedPurposes = new Set(["cold_prospecting", "public_prospecting", "standard", "onboarding_courtesy"]);
const startTag = "<!-- DEEPGRAM_SKILL_START -->";
const endTag = "<!-- DEEPGRAM_SKILL_END -->";

export function readVoiceSkillsCatalog(): VoiceSkillRecord[] {
  const records: VoiceSkillRecord[] = [];
  for (const [path, source] of Object.entries(rawSkills)) {
    const id = path.split("/").at(-2) ?? "";
    const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!frontmatter) continue;
    const metadata: Record<string, string> = {};
    for (const line of frontmatter[1].split(/\r?\n/)) {
      const kv = line.match(/^([a-z_]+):\s*(.*?)\s*$/);
      if (kv) metadata[kv[1]] = kv[2].replace(/^["']|["']$/g, "");
    }
    // Dossiers de documentation historiques sans activation : pas des skills moteur.
    if (metadata.enabled !== "true" && metadata.enabled !== "false") continue;
    if (metadata.name !== id) throw new Error(`Skill GitHub invalide: ${id}`);
    const purposes = (metadata.purposes ?? "").replace(/^\[|\]$/g, "")
      .split(",").map((value) => value.trim()).filter(Boolean);
    if (!purposes.length || purposes.some((value) => !allowedPurposes.has(value)))
      throw new Error(`Contextes invalides pour le skill: ${id}`);
    const start = source.indexOf(startTag);
    const end = source.indexOf(endTag);
    if (start === -1 || end < start || source.indexOf(startTag, start + 1) !== -1)
      throw new Error(`Bloc Deepgram manquant: ${id}`);
    const instructions = source.slice(start + startTag.length, end).trim();
    if (!instructions || instructions.length > 1100) throw new Error(`Skill trop long: ${id}`);
    const title = source.slice(frontmatter[0].length).match(/^#\s+(.+)$/m)?.[1]?.trim() ?? id;
    records.push({
      id,
      title,
      description: metadata.description || title,
      enabled: metadata.enabled === "true",
      purposes,
      priority: Number(metadata.priority ?? 50),
      instructions,
    });
  }
  return records.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
}
