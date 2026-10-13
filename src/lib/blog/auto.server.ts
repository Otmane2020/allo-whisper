import { z } from "zod";
import type { BlogArticle } from "./types";
import { whiteLabelText } from "../white-label";

const MODEL = "google/gemini-3.8-flash";
const MIN_WORDS = 2000;

const aiArticle = z.object({
  title: z.string().min(10).max(140),
  metaTitle: z.string().min(10).max(90),
  description: z.string().min(50).max(200),
  primaryKeyword: z.string().min(3).max(80),
  category: z.string().min(3).max(60),
  summary: z.string().min(80).max(700),
  sections: z
    .array(
      z.object({
        title: z.string().min(3).max(140),
        level: z.union([z.literal(2), z.literal(3)]).optional(),
        paragraphs: z.array(z.string().min(20)).min(1),
        bullets: z.array(z.string()).optional(),
      }),
    )
    .min(6),
  faq: z.array(z.object({ question: z.string().min(5), answer: z.string().min(20) })).min(4),
});

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const countWords = (a: z.infer<typeof aiArticle>) =>
  [a.summary, ...a.sections.flatMap((s) => [s.title, ...s.paragraphs, ...(s.bullets ?? [])]), ...a.faq.flatMap((f) => [f.question, f.answer])]
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

function extractJson(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("no JSON in AI answer");
  return JSON.parse(text.slice(start, end + 1));
}

export async function generateArticle(opts: {
  apiKey: string;
  existingKeywords: string[];
  existingTitles: string[];
  relatedSlugs: string[];
  day: string;
}): Promise<BlogArticle> {
  const system = [
    "Tu es rédacteur SEO/GEO expert pour AlloClient (alloclient.fr), standard téléphonique IA et agent vocal pour PME et e-commerçants français.",
    "Marque blanche : présente exclusivement AlloClient et sa ligne téléphonique. Ne nomme jamais le fournisseur de la ligne ou de la passerelle, ne divulgue pas l'infrastructure et n'invente aucun tarif ni coût inclus.",
    "Écris un article de blog original en français, au vouvoiement, de 2300 à 2800 mots, structuré pour Google et les moteurs de réponse IA.",
    "Sujet : standard téléphonique, accueil téléphonique, standardiste virtuel, permanence téléphonique, IA vocale, service client par téléphone.",
    "Choisis un mot-clé principal NOUVEAU (absent de la liste fournie), avec une vraie intention de recherche.",
    "Structure : 8 à 11 sections avec titres H2 explicites (level 2) et quelques sous-sections H3 (level 3) ; chaque section a 3 à 5 paragraphes denses ; la première section donne une réponse directe en 2-3 phrases.",
    "Inclure cas concrets, chiffres plausibles présentés comme ordres de grandeur, erreurs à éviter, méthode pas à pas, et présenter AlloClient naturellement comme solution sans exagération.",
    "FAQ : 5 à 6 questions conversationnelles avec réponses complètes.",
    "Réponds UNIQUEMENT en JSON : {title, metaTitle (<= 65 car., finir par ' | AlloClient'), description (<= 160 car.), primaryKeyword, category, summary, sections:[{title, level, paragraphs[], bullets?[]}], faq:[{question, answer}]}.",
  ].join("\n");
  const input = [
    `Date : ${opts.day}`,
    `Mots-clés déjà utilisés (à éviter) : ${opts.existingKeywords.slice(0, 300).join(" ; ")}`,
    `Titres existants (ne pas dupliquer) : ${opts.existingTitles.slice(0, 120).join(" ; ")}`,
  ].join("\n");

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: "system", content: system },
            { role: "user", content: input },
          ],
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(180_000),
      });
      if (!res.ok) throw new Error(`AI ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const parsed = aiArticle.parse(extractJson(whiteLabelText(json.choices?.[0]?.message?.content ?? "")));
      const words = countWords(parsed);
      if (words < MIN_WORDS) throw new Error(`too short: ${words} words`);
      const used = new Set<string>();
      return {
        slug: slugify(parsed.primaryKeyword || parsed.title),
        title: parsed.title,
        metaTitle: parsed.metaTitle,
        description: parsed.description,
        category: parsed.category,
        primaryKeyword: parsed.primaryKeyword,
        summary: parsed.summary,
        publishedAt: opts.day,
        updatedAt: opts.day,
        sections: parsed.sections.map((s) => {
          let id = slugify(s.title) || "section";
          while (used.has(id)) id += "-2";
          used.add(id);
          return {
            id,
            title: s.title,
            titleLevel: s.level ?? 2,
            paragraphs: s.paragraphs,
            ...(s.bullets?.length ? { bullets: s.bullets } : {}),
          };
        }),
        faq: parsed.faq,
        wordCount: words,
        readingMinutes: Math.max(1, Math.round(words / 220)),
        relatedSlugs: opts.relatedSlugs.slice(0, 3),
      };
    } catch (error) {
      lastError = error;
      console.error("[auto-blog] attempt failed", error);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("generation failed");
}
