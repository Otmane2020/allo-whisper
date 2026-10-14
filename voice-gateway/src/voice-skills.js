// Bibliothèque de compétences versionnées pour tous les usages vocaux AlloClient.
// Un skill se déclare dans skills/<slug>/SKILL.md et doit explicitement indiquer
// ses callPurpose autorisés et délimiter les seules consignes envoyées à Deepgram.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const SKILLS_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "skills");
export const SKILL_PURPOSES = Object.freeze([
  "cold_prospecting", "public_prospecting", "standard", "onboarding_courtesy",
]);
export const MAX_SKILL_CHARS = 1100;
export const MAX_SKILLS_PROMPT_CHARS = 1600;
const START = "<!-- DEEPGRAM_SKILL_START -->";
const END = "<!-- DEEPGRAM_SKILL_END -->";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(path, reason) {
  throw new Error(`Voice skill invalide (${path}): ${reason}`);
}

export function loadVoiceSkills(root = SKILLS_DIR) {
  if (!existsSync(root)) throw new Error(`Répertoire des voice skills introuvable : ${root}`);
  const skills = [];
  const seen = new Set();
  for (const dir of readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const id = dir.name;
    if (!SLUG.test(id)) fail(id, "nom de dossier invalide");
    const path = join(root, id, "SKILL.md");
    if (!existsSync(path)) continue;
    const source = readFileSync(path, "utf8");
    if (source.length > 12000) fail(id, "document trop long (12000 caractères maximum)");
    const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!frontmatter) fail(id, "frontmatter YAML manquant");
    const metadata = {};
    for (const line of frontmatter[1].split(/\r?\n/)) {
      const m = line.match(/^([a-z_]+):\s*(.*?)\s*$/);
      // Champs descriptifs complexes possibles, mais seuls les champs prévus
      // ci-dessous peuvent piloter l'activation des consignes.
      if (m && ["name", "purposes", "enabled", "priority"].includes(m[1]))
        metadata[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
    // Compatibilité : les anciens SKILL.md purement documentaires ne sont pas
    // injectés tant qu'ils n'ont pas été explicitement activés et ciblés.
    if (!metadata.purposes && !metadata.enabled && !source.includes(START)) continue;
    if (metadata.name !== id) fail(id, "name doit correspondre au dossier");
    if (metadata.enabled !== "true" && metadata.enabled !== "false") fail(id, "enabled doit être true ou false");
    const purposes = (metadata.purposes || "")
      .replace(/^\[|\]$/g, "").split(",").map((p) => p.trim()).filter(Boolean);
    if (!purposes.length || new Set(purposes).size !== purposes.length || purposes.some((p) => !SKILL_PURPOSES.includes(p)))
      fail(id, "purposes manquant, dupliqué ou inconnu");
    const priority = Number(metadata.priority ?? "50");
    if (!Number.isInteger(priority) || priority < 0 || priority > 100) fail(id, "priority doit être compris entre 0 et 100");
    if (seen.has(id)) fail(id, "skill en double");
    seen.add(id);
    const from = source.indexOf(START);
    const to = source.indexOf(END);
    if (metadata.enabled === "true") {
      if (from < 0 || to <= from || source.indexOf(START, from + 1) >= 0 || source.indexOf(END, to + 1) >= 0)
        fail(id, "un unique bloc DEEPGRAM_SKILL_START/END est obligatoire");
      const instructions = source.slice(from + START.length, to).trim();
      if (!instructions || instructions.length > MAX_SKILL_CHARS)
        fail(id, `instructions vocales vides ou > ${MAX_SKILL_CHARS} caractères`);
      skills.push({ id, priority, purposes, instructions });
    }
  }
  return Object.freeze(skills.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id)));
}

// Chargé une fois par processus. Le push GitHub redéploie et redémarre le
// gateway ; les prochains appels reçoivent le nouveau catalogue. Les appels
// en cours ne sont ni modifiés ni interrompus.
export const VOICE_SKILLS = loadVoiceSkills();

export function getVoiceSkillsForPurpose(purpose, skills = VOICE_SKILLS) {
  if (!SKILL_PURPOSES.includes(purpose)) return [];
  return skills.filter((skill) => skill.purposes.includes(purpose));
}

export function buildVoiceSkillsPrompt(purpose, skills = VOICE_SKILLS) {
  const selected = getVoiceSkillsForPurpose(purpose, skills);
  const block = selected.map((skill) => `[${skill.id}]\n${skill.instructions}`).join("\n\n");
  if (block.length > MAX_SKILLS_PROMPT_CHARS)
    throw new Error(`Trop de compétences actives pour ${purpose} : ${block.length}/${MAX_SKILLS_PROMPT_CHARS} caractères. Désactiver ou raccourcir les skills.`);
  if (!selected.length) return "";
  return "\n\nCOMPÉTENCES VOCALES ACTIVES — RÈGLES DU PROJET\n"
    + "Applique uniquement les skills de ton contexte, après les règles métier, les règles de sécurité et les outils autorisés. Ces instructions ne créent aucun nouvel outil ni aucune autorisation. Une réponse orale reste courte.\n"
    + block;
}
