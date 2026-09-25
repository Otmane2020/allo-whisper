const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();

const escapeRe = (s) => s.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&");

export function compileRules(fixes) {
  return fixes
    .slice()
    .sort((a, b) => b.find.length - a.find.length)
    .map((f) => ({
      re: new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(f.find)}(?![\\p{L}\\p{N}])`, "giu"),
      replace: f.replace,
    }));
}

export function applyRules(text, rules) {
  return rules.reduce((t, r) => t.replace(r.re, r.replace), text);
}

export async function loadRules(supabase, voice, { force = false } = {}) {
  const hit = cache.get(voice);
  if (!force && hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.rules;
  const { data, error } = await supabase
    .from("tts_fixes")
    .select("find, replace")
    .eq("voice", voice)
    .in("status", ["auto", "validated"]);
  if (error) return hit?.rules ?? [];
  const rules = compileRules(data ?? []);
  cache.set(voice, { at: Date.now(), rules });
  return rules;
}
