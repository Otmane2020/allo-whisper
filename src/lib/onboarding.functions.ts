import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

const PRIMARY_MODEL = "openai/gpt-6-astra";
const FALLBACK_MODEL = "google/gemini-3.8-flash";

export interface SiteProfile {
  url: string;
  companyName: string;
  agentName: string;
  /** Public favicon discovered on the shop homepage, not AlloClient branding. */
  faviconUrl?: string;
  /** True after the customer manually edits the greeting. */
  customGreeting?: boolean;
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

export function cleanCompanyName(value: string, hostname = ""): string {
  // SEO titles often look like "Brand - keyword | second slogan".
  const first = decodeEntities(value).replace(/\s+/g, " ").trim().split(/\s+[|–—-]\s+/)[0]?.trim() ?? "";
  if (first && first.length <= 80 && !/^(accueil|home|boutique en ligne|site officiel)$/i.test(first)) return first;
  return hostname.replace(/^www\./, "") || "votre entreprise";
}

export function professionalGreeting(companyName: string, agentName = "", context = "") {
  const company = cleanCompanyName(companyName);
  const name = agentName.trim();
  const introduction = name
    ? `Je suis ${name}, votre assistante virtuelle.`
    : "Je suis votre assistante virtuelle.";
  const furnitureMarketplace =
    /(?:meubles?.{0,30}occasion|annonces?.{0,30}meubles?|achat et vente de meubles|acheter et vendre vos meubles)/i.test(context);
  const help = furnitureMarketplace
    ? "Je peux vous accompagner pour acheter un meuble, déposer une annonce ou obtenir des informations."
    : "Je suis à votre disposition pour répondre à vos questions et vous accompagner.";
  return `Bonjour et bienvenue chez ${company}. ${introduction} ${help} Comment puis-je vous aider aujourd'hui ?`;
}

function extractFavicon(html: string, baseUrl: URL): string {
  if (html) {
    const links = html.match(/<link\b[^>]*>/gi) ?? [];
    const attribute = (tag: string, name: string): string => {
      const quoted = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(tag)?.[1];
      return quoted || new RegExp(`\\b${name}\\s*=\\s*([^\\s>]+)`, "i").exec(tag)?.[1] || "";
    };
    for (const link of links) {
      const rel = attribute(link, "rel");
      if (!/(?:^|\s)(?:icon|shortcut icon|apple-touch-icon)(?:\s|$)/i.test(rel)) continue;
      const href = decodeEntities(attribute(link, "href"));
      if (!href || /^data:/i.test(href)) continue;
      try {
        const icon = new URL(href, baseUrl);
        if (icon.protocol === "https:" || icon.protocol === "http:") return icon.href;
      } catch {
        // Ignore invalid icon URLs and continue with the next link.
      }
    }
  }
  return new URL("/favicon.ico", baseUrl).href;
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
    signal: AbortSignal.timeout(30_000),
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
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`${response.status}: ${(await response.text()).slice(0, 200)}`);
  }

  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new Error("fallback returned empty text");
  return text;
}

// Tolérance aux réponses IA trop longues : tronquer les champs au lieu de
// perdre l'analyse et remplacer tout le profil par des données génériques.
const aiText = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" ? value : value == null ? "" : String(value)),
    z.string(),
  ).transform((value) => value.trim().slice(0, max));

const aiList = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z.preprocess((value) => (Array.isArray(value) ? value : []), z.array(item))
    .transform((value) => value.slice(0, max));

const aiShape = z.object({
  companyName: aiText(80),
  sector: aiText(80),
  tagline: aiText(160),
  greeting: aiText(400),
  returnPolicy: aiText(400),
  capabilities: aiList(aiText(90), 6),
  intents: aiList(
    z.object({
      name: aiText(60),
      keywords: aiList(aiText(40), 8),
      reply: aiText(400),
      action: aiText(80),
    }),
    6,
  ),
  knowledge: aiList(z.object({ question: aiText(160), answer: aiText(500) }), 6),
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

    const unreadable = !html && !readable;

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

    const apiKey = process.env["LOVABLE_API_KEY"];
    const host = target.hostname.replace(/^www\./, "");
    const companyName = cleanCompanyName(title, host);
    const marketplace = /(?:meubles?.{0,30}occasion|annonces?.{0,30}meubles?|acheter et vendre vos meubles)/i.test(
      `${title} ${description} ${text.slice(0,1500)}`,
    );
    const fallbackProfile: SiteProfile = {
      url: target.toString(),
      companyName,
      agentName: "",
      faviconUrl: extractFavicon(html, target),
      sector: marketplace ? "Annonces de meubles d'occasion" : "Commerce en ligne",
      tagline: description || `Accueil téléphonique de ${companyName}`,
      greeting: professionalGreeting(companyName, "", `${title} ${description} ${text.slice(0,1000)}`),
      // A marketplace must not promise returns on behalf of individual sellers.
      returnPolicy: "",
      phone,
      email,
      capabilities: marketplace
        ? ["Disponible 24/7", "Aide à la publication d'annonces", "Questions sur l'achat et la vente"]
        : ["Disponible 24/7", "Informations sur les produits", "Assistance aux clients"],
      intents: [],
      knowledge: [],
    };

    if (!apiKey || unreadable) {
      return {
        ok: true as const,
        message: unreadable
          ? "Nous n'avons pas pu lire ce site : vérifiez et complétez les informations ci-dessous."
          : "",
        profile: fallbackProfile,
      };
    }

    const system = [
      "Tu prépares l'agent téléphonique IA d'une boutique française à partir du contenu de son site.",
      "Tu réponds UNIQUEMENT par un objet JSON valide, sans texte autour, avec les clés :",
      "companyName, sector, tagline, greeting, returnPolicy, capabilities (3 éléments courts),",
      "intents (3 à 4 éléments : name, keywords (3 à 6 mots-clés en minuscules), reply, action),",
      "knowledge (3 à 4 éléments : question, answer).",
      "Tout est rédigé en français, au vouvoiement, avec les informations réelles du site quand elles existent.",
      "Ne choisis jamais de prénom pour l'agent : le client le choisira lui-même.",
      "companyName doit contenir uniquement le nom commercial court, jamais un titre SEO, une description ou un slogan.",
      "Adapte la présentation, les services et les réponses au métier réel (marketplace, prestations, boutique, etc.).",
      "N'invente pas de politique de retour pour les places de marché entre particuliers.",
      "Le message d'accueil doit être professionnel, accueillant, au vouvoiement et lié à l'activité du site.",
      "Chaque réponse est concise et adaptée à la voix.",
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
      const companyName = cleanCompanyName(parsed.companyName || fallbackProfile.companyName, host);
      return {
        ok: true as const,
        message: "",
        profile: {
          ...fallbackProfile,
          ...(Object.fromEntries(
            Object.entries(parsed).filter(
              ([, value]) => value !== "" && !(Array.isArray(value) && value.length === 0),
            ),
          ) as Partial<typeof parsed>),
          companyName,
          agentName: "",
          greeting: professionalGreeting(
            companyName,
            "",
            `${parsed.sector || fallbackProfile.sector} ${parsed.tagline || fallbackProfile.tagline} ${title} ${description}`,
          ),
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


export type OnboardingStage =
  | "boutique"
  | "lea"
  | "forfait"
  | "paiement"
  | "ligne"
  | "completed";

export interface OnboardingProgress {
  stage: OnboardingStage;
  siteUrl: string;
  siteProfile: SiteProfile | null;
  selectedPlan: "essentiel" | "boutique" | "volume";
  billingInterval: "monthly" | "yearly";
  completed: boolean;
  updatedAt: string | null;
}

const onboardingStageSchema = z.enum([
  "boutique",
  "lea",
  "forfait",
  "paiement",
  "ligne",
  "completed",
]);

const persistedSiteProfileSchema = z.object({
  url: z.string().max(300),
  companyName: z.string().max(150),
  agentName: z.string().max(100),
  faviconUrl: z.string().url().max(500).optional(),
  customGreeting: z.boolean().optional(),
  sector: z.string().max(150),
  tagline: z.string().max(500),
  greeting: z.string().max(500),
  returnPolicy: z.string().max(4000),
  phone: z.string().max(50),
  email: z.string().max(200),
  capabilities: z.array(z.string().max(200)).max(20),
  intents: z
    .array(
      z.object({
        name: z.string().max(200),
        keywords: z.array(z.string().max(100)).max(30),
        reply: z.string().max(2000),
        action: z.string().max(1000),
      }),
    )
    .max(50),
  knowledge: z
    .array(
      z.object({
        question: z.string().max(500),
        answer: z.string().max(2000),
      }),
    )
    .max(100),
});

const onboardingProgressInputSchema = z.object({
  stage: onboardingStageSchema.optional(),
  siteUrl: z.string().max(300).nullable().optional(),
  siteProfile: persistedSiteProfileSchema.nullable().optional(),
  selectedPlan: z.enum(["essentiel", "boutique", "volume"]).optional(),
  billingInterval: z.enum(["monthly", "yearly"]).optional(),
});

function profileFromAgentSettings(
  companyName: string | null,
  value: unknown,
): SiteProfile | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const settings = value as Record<string, unknown>;
  const savedCompany =
    typeof settings["companyName"] === "string" ? settings["companyName"] : companyName ?? "";
  const agentName = typeof settings["agentName"] === "string" ? settings["agentName"] : "";
  const greeting = typeof settings["greeting"] === "string" ? settings["greeting"] : "";
  if (!savedCompany || savedCompany === "votre entreprise" || !greeting) return null;

  const knowledge = Array.isArray(settings["knowledge"])
    ? settings["knowledge"]
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const item = entry as Record<string, unknown>;
          if (typeof item["question"] !== "string" || typeof item["answer"] !== "string")
            return null;
          return { question: item["question"], answer: item["answer"] };
        })
        .filter((entry): entry is { question: string; answer: string } => Boolean(entry))
    : [];

  const intents = Array.isArray(settings["intents"])
    ? settings["intents"]
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const item = entry as Record<string, unknown>;
          if (
            typeof item["name"] !== "string" ||
            !Array.isArray(item["keywords"]) ||
            typeof item["reply"] !== "string" ||
            typeof item["action"] !== "string"
          )
            return null;
          return {
            name: item["name"],
            keywords: item["keywords"].filter((word): word is string => typeof word === "string"),
            reply: item["reply"],
            action: item["action"],
          };
        })
        .filter(
          (
            entry,
          ): entry is { name: string; keywords: string[]; reply: string; action: string } =>
            Boolean(entry),
        )
    : [];

  return {
    url: "",
    companyName: savedCompany,
    agentName,
    sector: "Commerce",
    tagline: "",
    greeting,
    returnPolicy:
      typeof settings["returnPolicy"] === "string" ? settings["returnPolicy"] : "",
    phone: "",
    email: "",
    capabilities: [
      "Répondre aux appels clients",
      "Consulter les informations de la boutique",
      "Transférer vers votre équipe si nécessaire",
    ],
    intents,
    knowledge,
  };
}

export const getOnboardingProgress = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OnboardingProgress> => {
    const [progressResult, subscriptionResult, telephonyResult, profileResult] =
      await Promise.all([
        context.supabase
          .from("onboarding_progress")
          .select(
            "stage,site_url,site_profile,selected_plan,billing_interval,updated_at,completed_at",
          )
          .eq("user_id", context.userId)
          .maybeSingle(),
        context.supabase
          .from("subscriptions")
          .select("status,plan,billing_interval")
          .eq("user_id", context.userId)
          .maybeSingle(),
        context.supabase
          .from("telephony_configs")
          .select("ovh_number,provisioning_status")
          .eq("business_id", context.userId)
          .maybeSingle(),
        context.supabase
          .from("profiles")
          .select("company_name,agent_settings")
          .eq("id", context.userId)
          .maybeSingle(),
      ]);

    if (progressResult.error) {
      console.error("[onboarding] lecture progression", progressResult.error.message);
    }

    const row = progressResult.data;
    const subscriptionStatus = subscriptionResult.data?.status ?? null;
    const hasPaidSubscription = ["active", "trialing", "past_due"].includes(
      subscriptionStatus ?? "",
    );
    const lineReady = Boolean(telephonyResult.data?.ovh_number);

    let stage: OnboardingStage =
      (row?.stage as OnboardingStage | null | undefined) ?? "boutique";

    let recoveredProfile: SiteProfile | null = null;
    if (row?.site_profile) {
      const parsed = persistedSiteProfileSchema.safeParse(row.site_profile);
      if (parsed.success) {
        const { faviconUrl, customGreeting, ...rest } = parsed.data;
        recoveredProfile = {
          ...rest,
          ...(faviconUrl ? { faviconUrl } : {}),
          ...(customGreeting ? { customGreeting } : {}),
        };
      }
    }
    if (!recoveredProfile) {
      recoveredProfile = profileFromAgentSettings(
        profileResult.data?.company_name ?? null,
        profileResult.data?.agent_settings,
      );
    }

    // Recovery for accounts created before onboarding persistence existed.
    if (!row && recoveredProfile) stage = "forfait";
    if (hasPaidSubscription && !lineReady) stage = "ligne";
    if (lineReady) stage = "completed";

    const selectedPlan =
      (row?.selected_plan as "essentiel" | "boutique" | "volume" | null | undefined) ??
      (subscriptionResult.data?.plan as "essentiel" | "boutique" | "volume" | null | undefined) ??
      "boutique";
    const billingInterval =
      (row?.billing_interval as "monthly" | "yearly" | null | undefined) ??
      (subscriptionResult.data?.billing_interval as "monthly" | "yearly" | null | undefined) ??
      "monthly";

    if (lineReady && row?.stage !== "completed") {
      const now = new Date().toISOString();
      const { error: completionError } = await context.supabase
        .from("onboarding_progress")
        .upsert(
          {
            user_id: context.userId,
            stage: "completed",
            site_url: row?.site_url ?? recoveredProfile?.url ?? null,
            site_profile:
              row?.site_profile ??
              (recoveredProfile ? (recoveredProfile as unknown as Json) : null),
            selected_plan: selectedPlan,
            billing_interval: billingInterval,
            completed_at: row?.completed_at ?? now,
            updated_at: now,
          },
          { onConflict: "user_id" },
        );
      if (completionError) {
        console.error("[onboarding] finalisation progression", completionError.message);
      }
    }

    return {
      stage,
      siteUrl: row?.site_url ?? recoveredProfile?.url ?? "",
      siteProfile: recoveredProfile,
      selectedPlan,
      billingInterval,
      completed: stage === "completed" || Boolean(row?.completed_at),
      updatedAt: row?.updated_at ?? null,
    };
  });

export const saveOnboardingProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => onboardingProgressInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: current, error: readError } = await context.supabase
      .from("onboarding_progress")
      .select(
        "stage,site_url,site_profile,selected_plan,billing_interval,completed_at",
      )
      .eq("user_id", context.userId)
      .maybeSingle();

    if (readError) {
      console.error("[onboarding] lecture avant sauvegarde", readError.message);
      return { ok: false as const, message: "Impossible d'enregistrer votre progression." };
    }

    const stage = data.stage ?? (current?.stage as OnboardingStage | null) ?? "boutique";
    const now = new Date().toISOString();
    const payload = {
      user_id: context.userId,
      stage,
      site_url:
        data.siteUrl !== undefined ? data.siteUrl : (current?.site_url ?? null),
      site_profile:
        data.siteProfile !== undefined
          ? (data.siteProfile as unknown as Json)
          : (current?.site_profile ?? null),
      selected_plan: data.selectedPlan ?? current?.selected_plan ?? "boutique",
      billing_interval: data.billingInterval ?? current?.billing_interval ?? "monthly",
      completed_at:
        stage === "completed" ? (current?.completed_at ?? now) : current?.completed_at ?? null,
      updated_at: now,
    };

    const { error } = await context.supabase
      .from("onboarding_progress")
      .upsert(payload, { onConflict: "user_id" });

    if (error) {
      console.error("[onboarding] sauvegarde progression", error.message);
      if (error.code === "23503") {
        return {
          ok: false as const,
          sessionExpired: true as const,
          message: "Votre compte n'est plus actif. Reconnectez-vous ou créez un nouveau compte.",
        };
      }
      return { ok: false as const, message: "Impossible d'enregistrer votre progression." };
    }

    return { ok: true as const, message: "" };
  });
