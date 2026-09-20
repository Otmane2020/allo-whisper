import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const PRIMARY_MODEL = "openai/gpt-6-astra";
const FALLBACK_MODEL = "google/gemini-3.8-flash";

export interface SiteProfile {
  url: string;
  companyName: string;
  agentName: string;
  sector: string;
  tagline: string;
  greeting: string;
  returnPolicy: string;
  phone: string;
  email: string;
  capabilities: string[];
  intents: { name: string; keywords: string[]; reply: string; action: string }[];
  knowledge: { question: string; answer: string }[];
}

function decodeEntities(value: string) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, num: string) => String.fromCodePoint(Number(num)));
}

function extractText(html: string) {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(stripped).replace(/\s+/g, " ").trim();
}

function firstMatch(html: string, regex: RegExp) {
  const match = regex.exec(html);
  return match?.[1] ? decodeEntities(match[1]).trim() : "";
}

function professionalGreeting(companyName: string, agentName = "Léa") {
  const company = companyName.trim() || "votre entreprise";
  const agent = agentName.trim() || "Léa";
  return `Bonjour, vous êtes bien chez ${company}. ${agent} à votre écoute. Comment puis-je vous aider ?`;
}

function extractJson(raw: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(raw);
  const candidate = fenced?.[1] ?? raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("réponse IA sans JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

async function callPrimary(apiKey: string, system: string, input: string) {
  const response = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: PRIMARY_MODEL,
      instructions: system,
      input,
      stream: true,
      store: false,
      reasoning: { effort: "low" },
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`primary ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";

  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "[DONE]") continue;
      try {
        const event = JSON.parse(raw) as { type?: string; delta?: string };
        if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
          text += event.delta;
        }
      } catch {
        // événement partiel
      }
    }
  }

  if (!text.trim()) throw new Error("primary returned empty text");
  return text.trim();
}

async function callFallback(apiKey: string, system: string, input: string) {
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: FALLBACK_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: input },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`${response.status}: ${(await response.text()).slice(0, 200)}`);
  }

  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new Error("fallback returned empty text");
  return text;
}

const aiShape = z.object({
  companyName: z.string().min(1).max(80),
  agentName: z.string().min(1).max(40),
  sector: z.string().min(1).max(80),
  tagline: z.string().min(1).max(160),
  greeting: z.string().min(1).max(400),
  returnPolicy: z.string().min(1).max(400),
  capabilities: z.array(z.string().min(1).max(90)).max(6),
  intents: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        keywords: z.array(z.string().min(1).max(40)).max(8),
        reply: z.string().min(1).max(400),
        action: z.string().min(1).max(80),
      }),
    )
    .max(6),
  knowledge: z
    .array(z.object({ question: z.string().min(1).max(160), answer: z.string().min(1).max(500) }))
    .max(6),
});

export const analyzeWebsite = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ url: z.string().min(3).max(300) }).parse(input),
  )
  .handler(async ({ data }) => {
    const raw = data.url.trim();
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

    let target: URL;
    try {
      target = new URL(normalized);
    } catch {
      return { ok: false as const, message: "Adresse de site invalide.", profile: null };
    }
    if (target.protocol !== "https:" && target.protocol !== "http:") {
      return { ok: false as const, message: "Adresse de site invalide.", profile: null };
    }

    let html = "";
    let readable = "";

    try {
      const siteResponse = await fetch(target.toString(), {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      if (siteResponse.ok) {
        html = (await siteResponse.text()).slice(0, 400_000);
      }
    } catch (error) {
      console.error("onboarding direct fetch failed", error);
    }

    if (!html) {
      // Certaines boutiques bloquent les robots : on repasse par un lecteur de page public.
      try {
        const proxied = await fetch(`https://r.jina.ai/${target.toString()}`, {
          headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "fr-FR,fr;q=0.9" },
          signal: AbortSignal.timeout(20_000),
        });
        if (proxied.ok) readable = (await proxied.text()).slice(0, 40_000);
      } catch (error) {
        console.error("onboarding proxy fetch failed", error);
      }
    }

    if (!html && !readable) {
      return {
        ok: false as const,
        message: "Impossible de lire ce site pour l'instant. Vérifiez l'adresse ou réessayez.",
        profile: null,
      };
    }

    const title = html
      ? firstMatch(html, /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) ||
        firstMatch(html, /<title[^>]*>([\s\S]*?)<\/title>/i)
      : (/^Title:\s*(.+)$/m.exec(readable)?.[1] ?? "").trim();
    const description = html
      ? firstMatch(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        firstMatch(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)
      : "";
    const text = (html ? extractText(html) : readable.replace(/\s+/g, " ").trim()).slice(0, 9000);
    const phone = /(\+33\s?[0-9](?:[\s.-]?[0-9]{2}){4}|0[1-9](?:[\s.-]?[0-9]{2}){4})/.exec(text)?.[1] ?? "";
    const email = /[\w.+-]+@[\w-]+\.[\w.]{2,}/.exec(text)?.[0] ?? "";

    const apiKey = process.env['LOVABLE_API_KEY'];
    const host = target.hostname.replace(/^www\./, "");
    const fallbackProfile: SiteProfile = {
      url: target.toString(),
      companyName: title || host,
      agentName: "Léa",
      sector: "Commerce en ligne",
      tagline: description || `Assistante téléphonique IA de ${title || host}`,
      greeting: professionalGreeting(title || host),
      returnPolicy: "Retour possible sous 14 jours après réception, produit non utilisé et dans son emballage d'origine.",
      phone,
      email,
      capabilities: ["Disponible 24/7", "Suivi de commande et de livraison", "Questions produits et retours"],
      intents: [],
      knowledge: [],
    };

    if (!apiKey) {
      return { ok: true as const, message: "", profile: fallbackProfile };
    }

    const system = [
      "Tu prépares l'agent téléphonique IA d'une boutique française à partir du contenu de son site.",
      "Tu réponds UNIQUEMENT par un objet JSON valide, sans texte autour, avec les clés :",
      "companyName, agentName, sector, tagline, greeting, returnPolicy, capabilities (3 éléments courts),",
      "intents (3 à 4 éléments : name, keywords (3 à 6 mots-clés en minuscules), reply, action),",
      "knowledge (3 à 4 éléments : question, answer).",
      "Tout est rédigé en français, au vouvoiement, avec les informations réelles du site quand elles existent.",
      "L'agent s'appelle par un prénom court et féminin ou masculin crédible.",
      "Le message d'accueil doit être direct et professionnel, sous cette forme : Bonjour, vous êtes bien chez [entreprise]. [prénom] à votre écoute. Comment puis-je vous aider ?",
      "Chaque réponse fait au maximum 2 phrases.",
    ].join("\n");

    const input = [
      `Site : ${target.toString()}`,
      `Titre : ${title || "(inconnu)"}`,
      `Description : ${description || "(inconnue)"}`,
      phone ? `Téléphone trouvé : ${phone}` : "",
      email ? `E-mail trouvé : ${email}` : "",
      "Contenu de la page d'accueil :",
      text,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      let answer: string;
      try {
        answer = await callPrimary(apiKey, system, input);
      } catch (primaryError) {
        console.error("onboarding primary failed", primaryError);
        answer = await callFallback(apiKey, system, input);
      }
      const parsed = aiShape.parse(extractJson(answer));
      const companyName = parsed.companyName.trim() || fallbackProfile.companyName;
      const agentName = parsed.agentName.trim() || fallbackProfile.agentName;
      return {
        ok: true as const,
        message: "",
        profile: {
          ...fallbackProfile,
          ...parsed,
          companyName,
          agentName,
          greeting: professionalGreeting(companyName, agentName),
          url: target.toString(),
          phone,
          email,
        } satisfies SiteProfile,
      };
    } catch (error) {
      console.error("onboarding analysis failed", error);
      return {
        ok: true as const,
        message: "Analyse partielle : nous avons utilisé les informations visibles sur le site.",
        profile: fallbackProfile,
      };
    }
  });
