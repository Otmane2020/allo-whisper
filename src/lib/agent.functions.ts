import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createDefaultAgentConfig, type AgentConfig } from "@/lib/demo-data";
import type { Json } from "@/integrations/supabase/types";

export function emptyAgentConfig(): AgentConfig {
  return {
    ...createDefaultAgentConfig(),
    agentName: "",
    companyName: "votre entreprise",
    greeting: "Bonjour, vous êtes bien chez votre entreprise. Comment puis-je vous aider ?",
    knowledge: [],
    transfers: [],
    intents: [],
    returnPolicy: "",
    afterHoursNumber: "",
    afterHoursMusicEnabled: false,
    afterHoursMusicLibraryId: "douceur",
    afterHoursMusicVolume: 0.18,
    recapSms: false,
    recapEmail: false,
    recapWhatsapp: false,
    autoTicket: false,
  };
}
const settingsSchema = z.object({
  agentName: z.string().max(100),
  companyName: z.string().min(1).max(150),
  brandFaviconUrl: z.string().url().max(500).optional(),
  template: z.string().max(100),
  greeting: z.string().min(3).max(500),
  returnPolicy: z.string().max(4000),
  hours: z
    .array(
      z.object({
        day: z.string().max(20),
        open: z.boolean(),
        from: z.string().regex(/^\d{2}:\d{2}$/),
        to: z.string().regex(/^\d{2}:\d{2}$/),
      }),
    )
    .max(7),
  knowledge: z
    .array(
      z.object({
        id: z.string().max(100),
        question: z.string().max(500),
        answer: z.string().max(2000),
      }),
    )
    .max(100),
  transfers: z
    .array(
      z.object({
        id: z.string().max(100),
        label: z.string().max(200),
        number: z.string().max(30),
        condition: z.string().max(1000),
      }),
    )
    .max(30),
  intents: z
    .array(
      z.object({
        id: z.string().max(100),
        kind: z.enum(["rendez_vous", "suivi", "horaires", "urgence", "personnalise"]),
        name: z.string().max(200),
        enabled: z.boolean(),
        keywords: z.array(z.string().max(100)).max(30),
        reply: z.string().max(2000),
        action: z.string().max(1000),
        transferNumber: z.string().max(30).optional(),
      }),
    )
    .max(50),
  tone: z.enum(["Chaleureux", "Professionnel", "Direct", "Rassurant"]),
  politeness: z.enum(["Tutoiement", "Vouvoiement", "Vouvoiement formel"]),
  afterHoursMode: z.enum(["repondeur", "message", "transfert"]),
  afterHoursMessage: z.string().max(500),
  afterHoursNumber: z.string().max(30),
  afterHoursMusicEnabled: z.boolean(),
  afterHoursMusicLibraryId: z.string().max(50),
  afterHoursMusicVolume: z.number().min(0).max(1),
  voiceId: z.string().max(100),
  speed: z.number().min(1).max(1.3),
  language: z.string().max(50),
  recapSms: z.boolean(),
  recapEmail: z.boolean(),
  recapWhatsapp: z.boolean(),
  autoTicket: z.boolean(),
});
export const getAgentSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, telephone] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("company_name,agent_settings")
        .eq("id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("telephony_configs")
        .select("greeting_message,speech_rate,voice_gender,language,after_hours_message")
        .eq("business_id", context.userId)
        .maybeSingle(),
    ]);
    if (profile.error || telephone.error)
      throw new Error("Impossible de charger les réglages de l'agent.");
    // A new account may not have a profile yet. Keep existing settings untouched.
    const saved = settingsSchema.partial().safeParse(profile.data?.agent_settings ?? {});
    return {
      ...emptyAgentConfig(),
      ...(saved.success ? saved.data : {}),
      companyName: profile.data?.company_name || "votre entreprise",
      language: telephone.data?.language?.startsWith("fr") ? "Français" : "Français",
      politeness:
        saved.success && saved.data.politeness === "Vouvoiement formel"
          ? "Vouvoiement formel"
          : "Vouvoiement",
      greeting:
        telephone.data?.greeting_message ||
        (saved.success ? saved.data.greeting : null) ||
        emptyAgentConfig().greeting,
      afterHoursMessage:
        telephone.data?.after_hours_message ||
        (saved.success ? saved.data.afterHoursMessage : null) ||
        emptyAgentConfig().afterHoursMessage,
      speed: Math.max(1, Math.min(1.3, Number(telephone.data?.speech_rate) || 1)),
      voiceId: telephone.data?.voice_gender === "homme" ? "marc" : "lea",
    } as AgentConfig;
  });
export const saveAgentSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => settingsSchema.parse(data))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("profiles")
      .upsert(
        { id: context.userId, company_name: data.companyName, agent_settings: data as unknown as Json },
        { onConflict: "id" },
      )
      .select("id")
      .single();
    if (error) throw new Error("Enregistrement de l'agent impossible.");
    const { error: phoneError } = await context.supabase.from("telephony_configs").upsert(
      {
        business_id: context.userId,
        greeting_message: data.greeting,
        speech_rate: data.speed,
        voice_gender: data.voiceId === "marc" || data.voiceId === "noah" ? "homme" : "femme",
        after_hours_message: data.afterHoursMessage,
        language: "fr-FR",
      },
      { onConflict: "business_id" },
    );
    if (phoneError)
      throw new Error("Agent enregistré, mais synchronisation téléphonique impossible. Réessayez.");
    return { ...data, brandFaviconUrl: data.brandFaviconUrl ?? "" };
  });
