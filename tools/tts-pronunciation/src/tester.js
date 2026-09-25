import { compileRules, applyRules } from "./fixes.js";

const DG = "https://api.deepgram.com/v1";
const env = (k, d) => process.env[k] ?? d;

export async function speak(text, voice) {
  const res = await fetch(`${DG}/speak?model=${encodeURIComponent(voice)}&encoding=mp3`, {
    method: "POST",
    headers: { Authorization: `Token ${env("DEEPGRAM_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error(`TTS ${res.status}: ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function hear(audio) {
  const q = new URLSearchParams({ model: env("STT_MODEL", "nova-3"), language: "fr", smart_format: "false", punctuate: "false" });
  const res = await fetch(`${DG}/listen?${q}`, {
    method: "POST",
    headers: { Authorization: `Token ${env("DEEPGRAM_API_KEY")}`, "Content-Type": "audio/mpeg" },
    body: audio,
  });
  if (!res.ok) throw new Error(`STT ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return json.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "";
}

export function normalize(s) {
  return String(s ?? "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/[’'`-]/g, " ")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function wer(ref, hyp) {
  const r = normalize(ref).split(" ").filter(Boolean);
  const h = normalize(hyp).split(" ").filter(Boolean);
  if (!r.length) return h.length ? 1 : 0;
  const d = Array.from({ length: r.length + 1 }, (_, i) => [i, ...Array(h.length).fill(0)]);
  for (let j = 1; j <= h.length; j++) d[0][j] = j;
  for (let i = 1; i <= r.length; i++)
    for (let j = 1; j <= h.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
  return d[r.length][h.length] / r.length;
}

async function proposeFix(sentence, heard, tried) {
  const prompt = `Une synthèse vocale française lit mal une phrase.
Phrase écrite : "${sentence}"
Ce qu'on entend (retranscrit) : "${heard}"
Réécritures déjà testées : ${tried.length ? tried.map((t) => `"${t.find}" -> "${t.replace}"`).join(" ; ") : "aucune"}

Identifie le plus petit fragment mal prononcé, un à trois mots exactement présents dans la phrase,
et propose une réécriture phonétique française qui conserve le sens.
Si la différence vient probablement du STT, réponds {"none":true}.
Réponds uniquement en JSON : {"find":"...","replace":"..."} ou {"none":true}.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": env("ANTHROPIC_API_KEY"),
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: env("FIX_MODEL", "claude-haiku-4-5-20251001"),
      max_tokens: 200,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`LLM ${res.status}: ${await res.text()}`);
  const text = (await res.json()).content?.[0]?.text ?? "";
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const value = JSON.parse(match[0]);
    if (value.none || !value.find || !value.replace) return null;
    if (!sentence.toLowerCase().includes(String(value.find).toLowerCase())) return null;
    return { find: String(value.find).trim(), replace: String(value.replace).trim() };
  } catch {
    return null;
  }
}

export async function testSentence(sentence, { voice, existingRules = [], maxTries = 4, maxWer = 0 }) {
  const base = applyRules(sentence, existingRules);
  const firstHeard = await hear(await speak(base, voice));
  if (wer(sentence, firstHeard) <= maxWer) return { sentence, ok: true, heard: firstHeard, fix: null, tries: 1 };

  const tried = [];
  let heard = firstHeard;
  for (let i = 0; i < maxTries; i++) {
    const fix = await proposeFix(sentence, heard, tried);
    if (!fix) break;
    tried.push(fix);
    const candidate = applyRules(base, compileRules([fix]));
    if (candidate === base) continue;
    heard = await hear(await speak(candidate, voice));
    if (wer(sentence, heard) <= maxWer) return { sentence, ok: true, heard: firstHeard, fix, tries: i + 2 };
  }
  return { sentence, ok: false, heard: firstHeard, fix: null, tries: tried.length + 1, tried };
}
