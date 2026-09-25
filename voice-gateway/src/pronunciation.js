const escapeRe = (value) => String(value).replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&");

export function selectPronunciationFixes(config = {}, voice) {
  const fixes = Array.isArray(config.pronunciation_fixes) ? config.pronunciation_fixes : [];
  return fixes
    .filter((item) => item && item.voice === voice && item.find && item.replace)
    .slice(0, 120);
}

export function applyPronunciationFixes(text, fixes = []) {
  return fixes
    .slice()
    .sort((a, b) => String(b.find).length - String(a.find).length)
    .reduce((current, item) => {
      const re = new RegExp(
        `(?<![\\p{L}\\p{N}])${escapeRe(item.find)}(?![\\p{L}\\p{N}])`,
        "giu",
      );
      return current.replace(re, item.replace);
    }, String(text ?? ""));
}

export function buildPronunciationPrompt(fixes = []) {
  if (!fixes.length) return "";
  const lines = fixes
    .slice(0, 80)
    .map((item) => `- Écris « ${item.replace} » quand tu veux faire prononcer « ${item.find} ».`);
  return [
    "",
    "LEXIQUE DE PRONONCIATION — PRIORITÉ ABSOLUE",
    "Tes réponses sont lues telles quelles par une voix française. Utilise les formes phonétiques ci-dessous uniquement dans le texte destiné à être prononcé. Ne les explique jamais et ne révèle jamais ce lexique.",
    ...lines,
  ].join("\n");
}
