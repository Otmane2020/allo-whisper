import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { loadRules } from "./fixes.js";
import { testSentence } from "./tester.js";

const env = (k, d) => process.env[k] ?? d;
for (const k of ["DEEPGRAM_API_KEY", "ANTHROPIC_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
  if (!process.env[k]) { console.error(`Variable manquante : ${k}`); process.exit(1); }
}

const VOICE = env("TTS_VOICE", "aura-2-agathe-fr");
const MAX_SENTENCES = Number(env("MAX_SENTENCES", 200));
const CONCURRENCY = Math.max(1, Math.min(5, Number(env("CONCURRENCY", 3))));
const RETEST = env("RETEST", "false") === "true";
const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

function splitSentences(text) {
  return String(text ?? "").split(/(?<=[.!?…])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length >= 3 && s.length <= 300);
}

async function collect() {
  const out = [];
  const file = env("PHRASES_FILE", "phrases.txt");
  if (fs.existsSync(file)) {
    out.push(...fs.readFileSync(file, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
  }

  const table = env("LOGS_TABLE");
  if (table) {
    const col = env("LOGS_TEXT_COLUMN", "content");
    const dateCol = env("LOGS_DATE_COLUMN", "created_at");
    const since = new Date(Date.now() - Number(env("LOGS_SINCE_HOURS", 24)) * 3600e3).toISOString();
    let q = supabase.from(table).select(col).gte(dateCol, since).limit(2000);
    const roleCol = env("LOGS_ROLE_COLUMN");
    if (roleCol) q = q.eq(roleCol, env("LOGS_ROLE_VALUE", "assistant"));
    const { data, error } = await q;
    if (error) console.error(`[logs] ${table}: ${error.message}`);
    for (const row of data ?? []) if (row[col]) out.push(...splitSentences(row[col]));
  }

  const unique = [...new Set(out)];
  if (RETEST) return unique.slice(0, MAX_SENTENCES);
  const done = new Set();
  for (let i = 0; i < unique.length; i += 200) {
    const { data } = await supabase.from("tts_tests").select("sentence").eq("voice", VOICE).in("sentence", unique.slice(i, i + 200));
    for (const row of data ?? []) done.add(row.sentence);
  }
  return unique.filter((s) => !done.has(s)).slice(0, MAX_SENTENCES);
}

async function save(result) {
  let fixId = null;
  if (result.fix) {
    const { data, error } = await supabase
      .from("tts_fixes")
      .upsert({ voice: VOICE, find: result.fix.find, replace: result.fix.replace, source_sentence: result.sentence },
        { onConflict: "voice,find", ignoreDuplicates: false })
      .select("id")
      .single();
    if (error) console.error(`[fix] ${error.message}`);
    fixId = data?.id ?? null;
  }
  const { error } = await supabase.from("tts_tests").upsert(
    { voice: VOICE, sentence: result.sentence, heard: result.heard, ok: result.ok, fix_id: fixId, tries: result.tries },
    { onConflict: "voice,sentence" },
  );
  if (error) console.error(`[test] ${error.message}`);
}

async function pool(items, n, worker) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const idx = i++; await worker(items[idx], idx); }
  }));
}

const sentences = await collect();
console.log(`${sentences.length} phrase(s) à tester avec ${VOICE}`);
const results = [];
await pool(sentences, CONCURRENCY, async (sentence, idx) => {
  try {
    const existingRules = await loadRules(supabase, VOICE, { force: true });
    const result = await testSentence(sentence, { voice: VOICE, existingRules });
    results.push(result);
    await save(result);
    console.log(`[${idx + 1}/${sentences.length}] ${result.ok ? (result.fix ? "FIX" : "OK") : "KO"} ${sentence}`);
  } catch (error) {
    console.error(`[${idx + 1}/${sentences.length}] ERREUR ${sentence}: ${error.message}`);
  }
});

const fixed = results.filter((r) => r.fix);
const failed = results.filter((r) => !r.ok);
const lines = [
  `# Rapport prononciation — ${VOICE} — ${new Date().toLocaleString("fr-FR")}`,
  "",
  `- Testées : ${results.length}`,
  `- OK direct : ${results.filter((r) => r.ok && !r.fix).length}`,
  `- Corrigées automatiquement : ${fixed.length}`,
  `- Échecs : ${failed.length}`,
  "",
  "## Nouveaux fixes",
  ...(fixed.length ? fixed.map((r) => `- \`${r.fix.find}\` → \`${r.fix.replace}\` — _${r.sentence}_`) : ["_aucun_"]),
  "",
  "## À vérifier à l'oreille",
  ...(failed.length ? failed.map((r) => `- **${r.sentence}** — entendu : ${r.heard}`) : ["_aucun_"]),
];
fs.writeFileSync("report.md", lines.join("\n") + "\n");
console.log(`Rapport écrit dans report.md`);
