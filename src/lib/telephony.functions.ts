import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AnswerMode = "always" | "overflow" | "off_hours";

export type TelephonyConfig = {
  ovhNumber: string;
  answerMode: AnswerMode;
  overflowSeconds: number;
  fallbackNumber: string;
  greetingMessage: string;
  greetingMusicType: "none" | "library";
  greetingMusicLibraryId: string;
  greetingMusicVolume: number;
  voiceGender: "femme" | "homme";
  language: string;
  speechRate: number;
  responseDelaySeconds: number;
  holdMessage: string;
  holdMusicType: "library" | "custom" | "none";
  holdMusicLibraryId: string;
  holdMusicPath: string | null;
  holdMusicVolume: number;
  holdMusicLoop: boolean;
  holdMixMode: "message_over_music" | "message_then_music" | "music_only" | "message_only";
  holdMessageRepeatSeconds: 0 | 15 | 30 | 60;
  transferNumber: string;
  afterHoursMessage: string;
  voicemailEnabled: boolean;
  greetingEnabled: boolean;
  holdEnabled: boolean;
  voicemailMaxSeconds: 30 | 60 | 120 | 180;
  voicemailMessage: string;
};

export const defaultTelephonyConfig: TelephonyConfig = {
  ovhNumber: "",
  answerMode: "always",
  overflowSeconds: 20,
  fallbackNumber: "",
  greetingMessage:
    "Bonjour, vous êtes bien chez votre entreprise. Comment puis-je vous aider ?",
  greetingMusicType: "none",
  greetingMusicLibraryId: "douceur",
  greetingMusicVolume: 0.18,
  voiceGender: "femme",
  language: "fr-FR",
  speechRate: 1.15,
  responseDelaySeconds: 0,
  holdMessage: "Un instant, je consulte votre dossier.",
  holdMusicType: "library",
  holdMusicLibraryId: "douceur",
  holdMusicPath: null,
  holdMusicVolume: 0.35,
  holdMusicLoop: true,
  holdMixMode: "message_over_music",
  holdMessageRepeatSeconds: 0,
  transferNumber: "",
  afterHoursMessage:
    "Nos bureaux sont actuellement fermés. Laissez-nous un message, nous vous rappelons.",
  voicemailEnabled: true,
  greetingEnabled: true,
  holdEnabled: true,
  voicemailMaxSeconds: 120,
  voicemailMessage:
    "Personne ne peut prendre votre appel pour le moment. Laissez un message après le signal.",
};

export const holdMusicLibrary = [
  { id: "douceur", label: "Douceur", description: "Calme et chaleureuse", url: "/audio/hold/douceur.wav" },
  { id: "moderne", label: "Moderne", description: "Épurée et dynamique", url: "/audio/hold/moderne.wav" },
  { id: "classique", label: "Classique", description: "Sobre et institutionnelle", url: "/audio/hold/classique.wav" },
  { id: "lounge", label: "Lounge", description: "Premium et détendue", url: "/audio/hold/lounge.wav" },
  { id: "zen", label: "Zen", description: "Très douce, faible densité", url: "/audio/hold/zen.wav" },
  { id: "corporate", label: "Corporate", description: "Professionnelle et neutre", url: "/audio/hold/corporate.wav" },
  { id: "piano", label: "Piano", description: "Élégante et discrète", url: "/audio/hold/piano.wav" },
  { id: "acoustic", label: "Acoustique", description: "Naturelle et accueillante", url: "/audio/hold/acoustic.wav" },
] as const;

type Row = {
  ovh_number: string | null;
  answer_mode: string;
  overflow_seconds: number;
  fallback_number: string | null;
  greeting_message: string;
  greeting_music_type: string;
  greeting_music_library_id: string;
  greeting_music_volume: number;
  voice_gender: string;
  language: string;
  speech_rate: number;
  response_delay_seconds: number;
  hold_message: string;
  hold_music_type: string;
  hold_music_library_id: string;
  hold_music_path: string | null;
  hold_music_volume: number;
  hold_music_loop: boolean;
  hold_mix_mode: string;
  hold_message_repeat_seconds: number;
  transfer_number: string | null;
  after_hours_message: string;
  voicemail_enabled: boolean;
  greeting_enabled?: boolean;
  hold_enabled?: boolean;
  voicemail_max_seconds: number;
  voicemail_message: string;
};

function toConfig(row: Row): TelephonyConfig {
  return {
    ovhNumber: row.ovh_number ?? "",
    answerMode: (["always", "overflow", "off_hours"].includes(row.answer_mode)
      ? row.answer_mode
      : "always") as AnswerMode,
    overflowSeconds: Number(row.overflow_seconds),
    fallbackNumber: row.fallback_number ?? "",
    greetingMessage: row.greeting_message,
    greetingMusicType: row.greeting_music_type === "library" ? "library" : "none",
    greetingMusicLibraryId: row.greeting_music_library_id || "douceur",
    greetingMusicVolume: Math.max(0, Math.min(1, Number(row.greeting_music_volume) || 0.18)),
    voiceGender: row.voice_gender === "homme" ? "homme" : "femme",
    language: row.language,
    speechRate: Math.max(1, Math.min(1.3, Number(row.speech_rate) || 1.15)),
    responseDelaySeconds: row.response_delay_seconds as TelephonyConfig["responseDelaySeconds"],
    holdMessage: row.hold_message,
    holdMusicType: (["library", "custom", "none"].includes(row.hold_music_type)
      ? row.hold_music_type
      : "library") as TelephonyConfig["holdMusicType"],
    holdMusicLibraryId: row.hold_music_library_id,
    holdMusicPath: row.hold_music_path,
    holdMusicVolume: Math.max(0, Math.min(1, Number(row.hold_music_volume) || 0.35)),
    holdMusicLoop: row.hold_music_loop,
    holdMixMode: (["message_over_music", "message_then_music", "music_only", "message_only"].includes(row.hold_mix_mode)
      ? row.hold_mix_mode
      : "message_over_music") as TelephonyConfig["holdMixMode"],
    holdMessageRepeatSeconds: ([0, 15, 30, 60].includes(Number(row.hold_message_repeat_seconds))
      ? Number(row.hold_message_repeat_seconds)
      : 0) as TelephonyConfig["holdMessageRepeatSeconds"],
    transferNumber: row.transfer_number ?? "",
    afterHoursMessage: row.after_hours_message,
    voicemailEnabled: row.voicemail_enabled ?? true,
    greetingEnabled: row.greeting_enabled ?? true,
    holdEnabled: row.hold_enabled ?? true,
    voicemailMaxSeconds: ([30, 60, 120, 180].includes(Number(row.voicemail_max_seconds))
      ? Number(row.voicemail_max_seconds)
      : 120) as TelephonyConfig["voicemailMaxSeconds"],
    voicemailMessage: row.voicemail_message,
  };
}

export const getTelephonyConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("telephony_configs")
      .select("*")
      .eq("business_id", context.userId)
      .maybeSingle();
    if (error) {
      console.error("[telephony] lecture config", error.message);
      return {
        ok: false as const,
        config: defaultTelephonyConfig,
        message: "Lecture de la configuration impossible.",
      };
    }
    return {
      ok: true as const,
      config: data ? toConfig(data as Row) : defaultTelephonyConfig,
      message: "",
    };
  });

const configSchema = z.object({
  ovhNumber: z.string().max(32),
  answerMode: z.enum(["always", "overflow", "off_hours"]),
  overflowSeconds: z.number().int().min(5).max(120),
  fallbackNumber: z.string().max(32),
  greetingMessage: z.string().min(5).max(500),
  greetingMusicType: z.enum(["none", "library"]),
  greetingMusicLibraryId: z.string().max(50),
  greetingMusicVolume: z.number().min(0).max(1),
  voiceGender: z.enum(["femme", "homme"]),
  language: z.string().min(2).max(10),
  speechRate: z.number().min(1).max(1.3),
  responseDelaySeconds: z.union([z.literal(0), z.literal(5), z.literal(10), z.literal(15)]),
  holdMessage: z.string().min(3).max(300),
  holdMusicType: z.enum(["library", "custom", "none"]),
  holdMusicLibraryId: z.string().max(50),
  holdMusicPath: z.string().max(300).nullable(),
  holdMusicVolume: z.number().min(0).max(1),
  holdMusicLoop: z.boolean(),
  holdMixMode: z.enum(["message_over_music", "message_then_music", "music_only", "message_only"]),
  holdMessageRepeatSeconds: z.union([z.literal(0), z.literal(15), z.literal(30), z.literal(60)]),
  transferNumber: z.string().max(32),
  afterHoursMessage: z.string().min(3).max(300),
  voicemailEnabled: z.boolean(),
  greetingEnabled: z.boolean().default(true),
  holdEnabled: z.boolean().default(true),
  voicemailMaxSeconds: z.union([z.literal(30), z.literal(60), z.literal(120), z.literal(180)]),
  voicemailMessage: z.string().min(3).max(300),
});

function describeTelephonySaveError(error: { code?: string; message?: string; details?: string | null }) {
  const raw = [error.code, error.message, error.details].filter(Boolean).join(" · ");
  const lower = raw.toLowerCase();

  if (
    lower.includes("greeting_music_type") ||
    lower.includes("greeting_music_library_id") ||
    lower.includes("greeting_music_volume") ||
    lower.includes("hold_mix_mode") ||
    lower.includes("hold_message_repeat_seconds") ||
    error.code === "PGRST204"
  ) {
    return "Migration audio manquante ou schéma non rechargé. Les colonnes du studio sonore ne sont pas encore visibles par l’API.";
  }
  if (error.code === "42501" || lower.includes("permission denied") || lower.includes("row-level security")) {
    return "Enregistrement refusé par les permissions de la base. Vérifiez les droits/RLS de telephony_configs.";
  }
  if (error.code === "23514" || lower.includes("check constraint")) {
    return "Une valeur du studio sonore ne respecte pas les contraintes de la base.";
  }
  return "Enregistrement impossible. Consultez le détail serveur pour identifier la cause.";
}

async function syncOvhCarrierRouting() {
  const gatewayUrl = (
    process.env["VOICE_GATEWAY_URL"] || "http://51.178.17.236:3000"
  ).replace(/\/+$/, "");
  const secret = process.env["VOICE_GATEWAY_SECRET"]?.trim();
  if (!secret) {
    return {
      ok: false as const,
      message: "Secret de synchronisation de la passerelle absent.",
    };
  }

  try {
    const response = await fetch(`${gatewayUrl}/sync-carrier-routing`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    const payload = (await response.json().catch(() => null)) as
      | { ok?: boolean; message?: string }
      | null;
    if (!response.ok || payload?.ok === false) {
      return {
        ok: false as const,
        message: payload?.message || "OVH n'a pas confirmé la remise à zéro du routage.",
      };
    }
    return { ok: true as const, message: "" };
  } catch (error) {
    console.error(
      "[telephony] synchronisation routage OVH",
      error instanceof Error ? error.message : "erreur réseau",
    );
    return {
      ok: false as const,
      message: "La configuration AlloClient est enregistrée, mais la synchronisation OVH a échoué.",
    };
  }
}


export const saveTelephonyConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => configSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("telephony_configs").upsert(
      {
        business_id: context.userId,
        ovh_number: data.ovhNumber || null,
        answer_mode: data.answerMode,
        overflow_seconds: data.overflowSeconds,
        fallback_number: data.fallbackNumber || null,
        greeting_message: data.greetingMessage,
        greeting_music_type: data.greetingMusicType,
        greeting_music_library_id: data.greetingMusicLibraryId,
        greeting_music_volume: data.greetingMusicVolume,
        voice_gender: data.voiceGender,
        language: data.language,
        speech_rate: data.speechRate,
        response_delay_seconds: data.responseDelaySeconds,
        hold_message: data.holdMessage,
        hold_music_type: data.holdMusicType,
        hold_music_library_id: data.holdMusicLibraryId,
        hold_music_path: data.holdMusicType === "custom" ? data.holdMusicPath : null,
        hold_music_volume: data.holdMusicVolume,
        hold_music_loop: data.holdMusicLoop,
        hold_mix_mode: data.holdMixMode,
        hold_message_repeat_seconds: data.holdMessageRepeatSeconds,
        transfer_number: data.transferNumber || null,
        after_hours_message: data.afterHoursMessage,
        voicemail_enabled: data.voicemailEnabled,
        greeting_enabled: data.greetingEnabled,
        hold_enabled: data.holdEnabled,
        voicemail_max_seconds: data.voicemailMaxSeconds,
        voicemail_message: data.voicemailMessage,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "business_id" },
    );

    if (error) {
      console.error("[telephony] enregistrement config", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return { ok: false as const, message: describeTelephonySaveError(error) };
    }

    const { data: saved, error: verifyError } = await context.supabase
      .from("telephony_configs")
      .select(
        "greeting_enabled,hold_enabled,voicemail_enabled,greeting_music_type,greeting_music_library_id,greeting_music_volume,hold_mix_mode,hold_message_repeat_seconds,hold_music_type,hold_music_library_id,hold_music_path,hold_music_volume,hold_music_loop",
      )
      .eq("business_id", context.userId)
      .maybeSingle();

    if (verifyError || !saved) {
      console.error("[telephony] vérification config", {
        code: verifyError?.code,
        message: verifyError?.message,
        details: verifyError?.details,
      });
      return {
        ok: false as const,
        message: verifyError
          ? describeTelephonySaveError(verifyError)
          : "Configuration écrite mais impossible à relire pour vérification.",
      };
    }

    const sameNumber = (actual: unknown, expected: number) =>
      Math.abs(Number(actual) - expected) < 0.0001;

    const verified =
      Boolean(saved.greeting_enabled) === data.greetingEnabled &&
      Boolean(saved.hold_enabled) === data.holdEnabled &&
      Boolean(saved.voicemail_enabled) === data.voicemailEnabled &&
      saved.greeting_music_type === data.greetingMusicType &&
      saved.greeting_music_library_id === data.greetingMusicLibraryId &&
      sameNumber(saved.greeting_music_volume, data.greetingMusicVolume) &&
      saved.hold_mix_mode === data.holdMixMode &&
      Number(saved.hold_message_repeat_seconds) === data.holdMessageRepeatSeconds &&
      saved.hold_music_type === data.holdMusicType &&
      saved.hold_music_library_id === data.holdMusicLibraryId &&
      (saved.hold_music_path ?? null) ===
        (data.holdMusicType === "custom" ? data.holdMusicPath : null) &&
      sameNumber(saved.hold_music_volume, data.holdMusicVolume) &&
      Boolean(saved.hold_music_loop) === data.holdMusicLoop;

    if (!verified) {
      console.error("[telephony] configuration relue différente de la sauvegarde demandée", {
        business_id: context.userId,
      });
      return {
        ok: false as const,
        message: "La base a répondu sans erreur mais certains réglages audio n’ont pas été conservés.",
      };
    }

    if (data.ovhNumber.trim()) {
      const carrierSync = await syncOvhCarrierRouting();
      if (!carrierSync.ok) {
        return {
          ok: false as const,
          message:
            "Configuration AlloClient enregistrée, mais la ligne OVH n'est pas encore synchronisée : " +
            carrierSync.message,
        };
      }
    }

    return {
      ok: true as const,
      message: data.ovhNumber.trim()
        ? "Configuration enregistrée et routage OVH synchronisé avec AlloClient."
        : "Configuration enregistrée et vérifiée.",
    };
  });

export const resetTelephonyConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("telephony_configs")
      .delete()
      .eq("business_id", context.userId);
    if (error) {
      console.error("[telephony] réinitialisation config", error.message);
      return { ok: false as const, message: "Réinitialisation impossible." };
    }
    return { ok: true as const, config: defaultTelephonyConfig, message: "" };
  });

// Aperçu vocal généré côté serveur (la clé ne quitte jamais le serveur).
const PREVIEW_VOICES: Record<"femme" | "homme", string> = {
  femme: "Kore",
  homme: "Charon",
};

export const previewTelephonyMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({ text: z.string().min(3).max(500), voiceGender: z.enum(["femme", "homme"]) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"]?.trim();
    if (!apiKey) {
      console.error("[telephony] service vocal indisponible : configuration serveur absente");
      return {
        ok: false as const,
        audio: "",
        message: "L’aperçu vocal est momentanément indisponible. Réessayez dans un instant.",
      };
    }
    try {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/audio/speech", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-3.1-flash-tts-preview",
          contents: [{ role: "user", parts: [{ text: `Dites naturellement en français : ${data.text}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: PREVIEW_VOICES[data.voiceGender] } } },
          },
          stream_format: "audio",
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
        const safeMessage = body?.message ?? body?.error?.message;
        console.error("[telephony] aperçu vocal refusé", response.status, safeMessage ?? "");
        return { ok: false as const, audio: "", message: safeMessage || "L’aperçu vocal est momentanément indisponible. Réessayez dans un instant." };
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      return { ok: true as const, audio: `data:${response.headers.get("content-type") || "audio/wav"};base64,${buffer.toString("base64")}`, message: "" };
    } catch (error) {
      console.error("[telephony] aperçu vocal indisponible", error instanceof Error ? error.message : "erreur réseau");
      return { ok: false as const, audio: "", message: "Le service vocal ne répond pas. Réessayez dans quelques instants." };
    }
  });

export const deleteHoldMusic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ path: z.string().min(3).max(300) }).parse(data))
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`${context.userId}/`)) {
      return { ok: false as const, message: "Fichier invalide." };
    }
    const { error } = await context.supabase.storage.from("hold-music").remove([data.path]);
    if (error) {
      console.error("[telephony] suppression musique", error.message);
      return { ok: false as const, message: "Suppression impossible." };
    }
    return { ok: true as const, message: "" };
  });


/* ------------------------------------------------------------------ */
/* Activation de ligne après paiement                                  */
/* ------------------------------------------------------------------ */

export type LineProvisioningStatus =
  | "not_requested"
  | "requested"
  | "provisioning"
  | "action_required"
  | "active";

export type LineNumberMode = "new" | "keep";

export type LineConnectionMode =
  | "new_number"
  | "forward_all"
  | "forward_overflow"
  | "forward_off_hours"
  | "portability";

export type LineActivationState = {
  subscriptionEligible: boolean;
  subscriptionStatus: string | null;
  lineReady: boolean;
  lineNumber: string | null;
  displayNumber: string | null;
  provisioningStatus: LineProvisioningStatus;
  numberMode: LineNumberMode | null;
  requestedPrefix: string | null;
  existingNumber: string | null;
  connectionMode: LineConnectionMode | null;
  submittedAt: string | null;
};

const ELIGIBLE_LINE_SUBSCRIPTION_STATUSES = new Set(["active", "trialing"]);
const LINE_PREFIXES = ["01", "02", "03", "04", "05", "09"] as const;

const lineRequestSchema = z.discriminatedUnion("numberMode", [
  z.object({
    numberMode: z.literal("new"),
    requestedPrefix: z.enum(LINE_PREFIXES),
    connectionMode: z.literal("new_number"),
    existingNumber: z.string().max(32).optional().default(""),
  }),
  z.object({
    numberMode: z.literal("keep"),
    requestedPrefix: z.string().max(0).optional().default(""),
    existingNumber: z
      .string()
      .trim()
      .min(10)
      .max(20)
      .refine(
        (value) => /^(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}$/.test(value),
        "Numéro français invalide.",
      ),
    // Pour un numéro existant, AlloClient prépare une ligne de destination.
    // Le client garde son numéro public et configure ensuite le renvoi chez son opérateur.
    connectionMode: z.literal("forward_all"),
  }),
]);

function normalizeFrenchDisplayNumber(value: string): string {
  return value.trim().replace(/[ .-]/g, "");
}

export const getLineActivationState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LineActivationState> => {
    const [subscriptionResult, telephonyResult] = await Promise.all([
      context.supabase
        .from("subscriptions")
        .select("status")
        .eq("user_id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("telephony_configs")
        .select(
          "ovh_number,provisioning_status,requested_number_mode,requested_prefix,existing_number,connection_mode,line_request_submitted_at",
        )
        .eq("business_id", context.userId)
        .maybeSingle(),
    ]);

    if (subscriptionResult.error) {
      console.error("[telephony] lecture abonnement pour activation", subscriptionResult.error.message);
    }
    if (telephonyResult.error) {
      console.error("[telephony] lecture activation ligne", telephonyResult.error.message);
    }

    const subscriptionStatus = subscriptionResult.data?.status ?? null;
    const row = telephonyResult.data;
    const lineNumber = row?.ovh_number ?? null;
    const storedStatus = (row?.provisioning_status ?? "not_requested") as LineProvisioningStatus;
    const provisioningStatus: LineProvisioningStatus = lineNumber ? "active" : storedStatus;

    return {
      subscriptionEligible: ELIGIBLE_LINE_SUBSCRIPTION_STATUSES.has(subscriptionStatus ?? ""),
      subscriptionStatus,
      lineReady: Boolean(lineNumber),
      lineNumber,
      displayNumber:
        row?.requested_number_mode === "keep" && row?.existing_number
          ? row.existing_number
          : lineNumber,
      provisioningStatus,
      numberMode: (row?.requested_number_mode as LineNumberMode | null | undefined) ?? null,
      requestedPrefix: row?.requested_prefix ?? null,
      existingNumber: row?.existing_number ?? null,
      connectionMode: (row?.connection_mode as LineConnectionMode | null | undefined) ?? null,
      submittedAt: row?.line_request_submitted_at ?? null,
    };
  });

export const requestLineActivation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => lineRequestSchema.parse(input))
  .handler(async ({ data, context }) => {
    const [subscriptionResult, currentConfigResult] = await Promise.all([
      context.supabase
        .from("subscriptions")
        .select("status")
        .eq("user_id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("telephony_configs")
        .select("ovh_number,provisioning_status")
        .eq("business_id", context.userId)
        .maybeSingle(),
    ]);

    if (subscriptionResult.error) {
      console.error("[telephony] vérification abonnement activation", subscriptionResult.error.message);
      return { ok: false as const, message: "Impossible de vérifier votre forfait pour le moment." };
    }

    const subscriptionStatus = subscriptionResult.data?.status ?? null;
    if (!ELIGIBLE_LINE_SUBSCRIPTION_STATUSES.has(subscriptionStatus ?? "")) {
      return {
        ok: false as const,
        message: "Activez d'abord votre forfait avant de demander une ligne.",
      };
    }

    if (currentConfigResult.error) {
      console.error("[telephony] vérification ligne existante", currentConfigResult.error.message);
      return { ok: false as const, message: "Impossible de vérifier votre ligne pour le moment." };
    }

    if (currentConfigResult.data?.ovh_number) {
      return { ok: false as const, message: "Votre ligne est déjà active." };
    }

    if (currentConfigResult.data?.provisioning_status === "provisioning") {
      return {
        ok: false as const,
        message: "Votre ligne est déjà en cours de préparation. Contactez le support pour la modifier.",
      };
    }

    const submittedAt = new Date().toISOString();
    const existingNumber =
      data.numberMode === "keep" ? normalizeFrenchDisplayNumber(data.existingNumber) : null;
    const requestedPrefix = data.numberMode === "new" ? data.requestedPrefix : null;

    const { error } = await context.supabase.from("telephony_configs").upsert(
      {
        business_id: context.userId,
        provisioning_status: "requested",
        requested_number_mode: data.numberMode,
        requested_prefix: requestedPrefix,
        existing_number: existingNumber,
        connection_mode: data.connectionMode,
        line_request_submitted_at: submittedAt,
        updated_at: submittedAt,
      },
      { onConflict: "business_id" },
    );

    if (error) {
      console.error("[telephony] demande activation ligne", error.message);
      return {
        ok: false as const,
        message: "La demande d'activation n'a pas pu être enregistrée. Réessayez.",
      };
    }

    try {
      const { emailTemplates, sendEmail } = await import("@/lib/email.server");
      const clientEmail = (context.claims as { email?: string } | null)?.email ?? null;
      const { data: profile } = await context.supabase
        .from("profiles")
        .select("company_name,email")
        .eq("id", context.userId)
        .maybeSingle();
      const company = profile?.company_name ?? "";
      const email = profile?.email ?? clientEmail;
      const details = [
        `Type : ${data.numberMode === "new" ? `nouveau numéro (préfixe ${requestedPrefix ?? "—"})` : `conservation du numéro ${existingNumber ?? "—"}`}`,
        `Raccordement : ${data.connectionMode}`,
        `Déposée le : ${submittedAt}`,
        `Identifiant client : ${context.userId}`,
      ].join("\n");

      await Promise.all([
        email
          ? sendEmail({
              to: email,
              label: "line-request-received",
              idempotencyKey: `line-request-client-${context.userId}-${submittedAt}`,
              ...emailTemplates.lineRequestReceived(
                company,
                data.numberMode === "new" ? "nouveau numéro" : "conservation de votre numéro",
              ),
            })
          : Promise.resolve(null),
        sendEmail({
          label: "line-request-forward",
          idempotencyKey: `line-request-admin-${context.userId}-${submittedAt}`,
          ...emailTemplates.lineRequestForward(email ?? "inconnu", company, details),
        }),
      ]);
    } catch (notifyError) {
      console.error(
        "[telephony] notification demande de ligne",
        notifyError instanceof Error ? notifyError.message : notifyError,
      );
    }

    return {
      ok: true as const,
      message:
        data.numberMode === "new"
          ? "Votre demande de numéro a été enregistrée. Nous préparons maintenant votre ligne."
          : "Votre ligne AlloClient va être préparée. Dès qu'elle sera active, nous vous afficherons le numéro vers lequel renvoyer vos appels.",
    };
  });
