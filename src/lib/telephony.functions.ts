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
  transferNumber: string;
  afterHoursMessage: string;
  voicemailMessage: string;
};

export const defaultTelephonyConfig: TelephonyConfig = {
  ovhNumber: "",
  answerMode: "always",
  overflowSeconds: 20,
  fallbackNumber: "",
  greetingMessage:
    "Bonjour et bienvenue. Je suis votre assistante virtuelle. Comment puis-je vous aider aujourd'hui ?",
  voiceGender: "femme",
  language: "fr-FR",
  speechRate: 1.08,
  responseDelaySeconds: 0,
  holdMessage: "Un instant, je consulte votre dossier.",
  holdMusicType: "library",
  holdMusicLibraryId: "douceur",
  holdMusicPath: null,
  holdMusicVolume: 0.5,
  holdMusicLoop: true,
  transferNumber: "",
  afterHoursMessage:
    "Nos bureaux sont actuellement fermés. Laissez-nous un message, nous vous rappelons.",
  voicemailMessage:
    "Personne ne peut prendre votre appel pour le moment. Laissez un message après le signal.",
};

export const holdMusicLibrary = [
  { id: "douceur", label: "Douceur", url: "/audio/hold/douceur.wav" },
  { id: "moderne", label: "Moderne", url: "/audio/hold/moderne.wav" },
  { id: "classique", label: "Classique", url: "/audio/hold/classique.wav" },
] as const;

type Row = {
  ovh_number: string | null;
  answer_mode: string;
  overflow_seconds: number;
  fallback_number: string | null;
  greeting_message: string;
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
  transfer_number: string | null;
  after_hours_message: string;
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
    voiceGender: row.voice_gender === "homme" ? "homme" : "femme",
    language: row.language,
    speechRate: Math.max(1, Math.min(1.3, Number(row.speech_rate) || 1.08)),
    responseDelaySeconds: row.response_delay_seconds as TelephonyConfig["responseDelaySeconds"],
    holdMessage: row.hold_message,
    holdMusicType: (["library", "custom", "none"].includes(row.hold_music_type)
      ? row.hold_music_type
      : "library") as TelephonyConfig["holdMusicType"],
    holdMusicLibraryId: row.hold_music_library_id,
    holdMusicPath: row.hold_music_path,
    holdMusicVolume: Number(row.hold_music_volume),
    holdMusicLoop: row.hold_music_loop,
    transferNumber: row.transfer_number ?? "",
    afterHoursMessage: row.after_hours_message,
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
  transferNumber: z.string().max(32),
  afterHoursMessage: z.string().min(3).max(300),
  voicemailMessage: z.string().min(3).max(300),
});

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
        transfer_number: data.transferNumber || null,
        after_hours_message: data.afterHoursMessage,
        voicemail_message: data.voicemailMessage,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "business_id" },
    );
    if (error) {
      console.error("[telephony] enregistrement config", error.message);
      return { ok: false as const, message: "Enregistrement impossible." };
    }
    return { ok: true as const, message: "" };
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

// Aperçu vocal généré côté serveur via Deepgram TTS (la clé ne quitte jamais le serveur).
const PREVIEW_VOICES: Record<"femme" | "homme", string[]> = {
  femme: ["aura-2-agathe-fr"],
  homme: ["aura-2-hector-fr"],
};

export const previewTelephonyMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({ text: z.string().min(3).max(500), voiceGender: z.enum(["femme", "homme"]) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env["DEEPGRAM_API_KEY"];
    if (!apiKey) {
      return { ok: false as const, audio: "", message: "La clé Deepgram n'est pas configurée." };
    }
    let lastError = "";
    for (const voice of PREVIEW_VOICES[data.voiceGender]) {
      try {
        const response = await fetch(
          `https://api.deepgram.com/v1/speak?model=${voice}&encoding=mp3`,
          {
            method: "POST",
            headers: { Authorization: `Token ${apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ text: data.text }),
            signal: AbortSignal.timeout(15000),
          },
        );
        if (!response.ok) {
          lastError = `${voice}: ${response.status}`;
          continue;
        }
        const buffer = Buffer.from(await response.arrayBuffer());
        return {
          ok: true as const,
          audio: `data:audio/mpeg;base64,${buffer.toString("base64")}`,
          message: "",
        };
      } catch (error) {
        lastError = error instanceof Error ? error.message : "erreur réseau";
      }
    }
    console.error("[telephony] aperçu vocal refusé", lastError);
    return {
      ok: false as const,
      audio: "",
      message: "Deepgram n'a pas pu générer l'aperçu vocal. Réessayez dans un instant.",
    };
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
