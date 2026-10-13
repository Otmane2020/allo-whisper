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

function professionalGreeting(companyName: string, agentName = "") {
  const company = companyName.trim() || "votre entreprise";
  const agent = agentName.trim();
  return agent
    ? `Bonjour, vous êtes bien chez ${company}. ${agent} à votre écoute. Comment puis-je vous aider ?`
    : `Bonjour, vous êtes bien chez ${company}. Comment puis-je vous aider ?`;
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

// Tolérant : l'IA dépasse parfois les longueurs ou le nombre d'éléments ;
// on tronque au lieu de rejeter toute l'analyse.
const text = (max: number) =>
  z.preprocess((v) => (typeof v === "string" ? v : v == null ? "" : String(v)), z.string())
    .transform((v) => v.trim().slice(0, max));
const list = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(item)).transform((a) => a.slice(0, max));

const aiShape = z.object({
  companyName: text(80),
  sector: text(80),
  tagline: text(160),
  greeting: text(400),
  returnPolicy: text(400),
  capabilities: list(text(90), 6),
  intents: list(
    z.object({
      name: text(60),
      keywords: list(text(40), 8),
      reply: text(400),
      action: text(80),
    }),
    6,
  ),
  knowledge: list(z.object({ question: text(160), answer: text(500) }), 6),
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
      agentName: "",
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
      "companyName, sector, tagline, greeting, returnPolicy, capabilities (3 éléments courts),",
      "intents (3 à 4 éléments : name, keywords (3 à 6 mots-clés en minuscules), reply, action),",
      "knowledge (3 à 4 éléments : question, answer).",
      "Tout est rédigé en français, au vouvoiement, avec les informations réelles du site quand elles existent.",
      "Ne choisis jamais de prénom pour l'agent : le client le choisira lui-même.",
      "Le message d'accueil doit être direct et professionnel, sans prénom, sous cette forme : Bonjour, vous êtes bien chez [entreprise]. Comment puis-je vous aider ?",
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
      return {
        ok: true as const,
        message: "",
        profile: {
          ...fallbackProfile,
          ...(Object.fromEntries(
            Object.entries(parsed).filter(
              ([, v]) => v !== "" && !(Array.isArray(v) && v.length === 0),
            ),
          ) as Partial<typeof parsed>),
          companyName,
          agentName: "",
          greeting: professionalGreeting(companyName),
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
      if (parsed.success) recoveredProfile = parsed.data;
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
        // Le compte de cette session n'existe plus (supprimé) : il faut se reconnecter.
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
