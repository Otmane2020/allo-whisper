import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { VOICE_PATH, normalizeFrenchNumber } from "@/lib/twilio-core";

const PUBLIC_BASE = "https://allo-whisper.lovable.app";

/** Lance un appel sortant de démonstration vers un numéro vérifié. */
export const startTestCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ to: z.string().min(6).max(25) }).parse(input))
  .handler(async ({ data }) => {
    const accountSid = process.env["TWILIO_ACCOUNT_SID"];
    const authToken = process.env["TWILIO_AUTH_TOKEN"];
    const keySid = process.env["TWILIO_API_KEY_SID"];
    const keySecret = process.env["TWILIO_API_KEY_SECRET"];
    const from = process.env["TWILIO_FROM_NUMBER"] ?? "+4915888620339";

    // Les comptes d'essai refusent parfois l'authentification par clé API :
    // on privilégie l'Auth Token du compte, avec la clé API en repli.
    const basicUser = authToken ? accountSid : keySid;
    const basicPass = authToken ? authToken : keySecret;

    if (!accountSid || !basicUser || !basicPass) {
      return { ok: false as const, callSid: "", message: "Les identifiants Twilio ne sont pas configurés." };
    }

    const to = normalizeFrenchNumber(data.to);
    if (!to) {
      return {
        ok: false as const,
        callSid: "",
        message: "Numéro invalide. Utilisez le format 07XXXXXXXX ou +337XXXXXXXX.",
      };
    }

    // Appel minimal : aucun paramètre réservé aux comptes payants
    // (pas de record, machineDetection, statusCallback, sendDigits, byoc, sip...).
    const body = new URLSearchParams({
      To: to,
      From: from,
      Url: `${PUBLIC_BASE}${VOICE_PATH}`,
    });

    try {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: `Basic ${Buffer.from(`${basicUser}:${basicPass}`).toString("base64")}`,
          },
          body,
        },
      );

      const payload = (await response.json()) as {
        sid?: string;
        message?: string;
        code?: number;
        more_info?: string;
      };

      if (!response.ok) {
        console.error("[twilio] appel refusé", response.status, payload.code, payload.message);
        const trialBlocked = payload.code === 573002 || payload.code === 21219;
        return {
          ok: false as const,
          callSid: "",
          message: trialBlocked
            ? `Compte Twilio en mode essai (erreur ${payload.code}) : le numéro ${to} doit être ajouté comme destinataire vérifié, ou le compte doit passer en payant avec un numéro acheté.`
            : `Twilio a refusé l'appel (${payload.code ?? response.status}) : ${payload.message ?? "erreur inconnue"}`,
        };
      }

      return { ok: true as const, callSid: payload.sid ?? "", message: `Appel lancé vers ${to}.` };
    } catch (error) {
      console.error("[twilio] erreur réseau", error);
      return { ok: false as const, callSid: "", message: "Impossible de joindre Twilio pour le moment." };
    }
  });

/** Liste les numéros Twilio disponibles sur le compte (utile pour diagnostiquer les essais). */
export const getTwilioNumbers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const accountSid = process.env["TWILIO_ACCOUNT_SID"];
    const authToken = process.env["TWILIO_AUTH_TOKEN"];

    if (!accountSid || !authToken) {
      return { ok: false as const, numbers: [] as { sid: string; number: string; friendly: string }[], message: "Identifiants Twilio non configurés." };
    }

    try {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/IncomingPhoneNumbers.json`,
        {
          headers: {
            Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          },
        },
      );
      const payload = (await response.json()) as {
        incoming_phone_numbers?: { sid: string; phone_number: string; friendly_name: string }[];
        message?: string;
        code?: number;
      };

      if (!response.ok) {
        return {
          ok: false as const,
          numbers: [] as { sid: string; number: string; friendly: string }[],
          message: `Twilio a refusé la lecture des numéros (${payload.code ?? response.status}) : ${payload.message ?? "erreur inconnue"}`,
        };
      }

      return {
        ok: true as const,
        numbers: (payload.incoming_phone_numbers ?? []).map((n) => ({
          sid: n.sid,
          number: n.phone_number,
          friendly: n.friendly_name,
        })),
        message: "",
      };
    } catch (error) {
      console.error("[twilio] erreur réseau lecture numéros", error);
      return { ok: false as const, numbers: [] as { sid: string; number: string; friendly: string }[], message: "Impossible de joindre Twilio." };
    }
  });

export type LiveCall = {
  callSid: string;
  from: string;
  to: string;
  direction: string;
  status: string;
  summary: string;
  startedAt: string;
  durationSeconds: number | null;
  transcript: { role: string; content: string; createdAt: string }[];
};

/** Journal des appels téléphoniques réels enregistrés par les webhooks Twilio. */
export const listLiveCalls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: rows, error } = await context.supabase
      .from("calls")
      .select("call_sid, from_number, to_number, direction, status, summary, started_at, duration_seconds")
      .order("started_at", { ascending: false })
      .limit(25);

    if (error) {
      console.error("[twilio] lecture des appels impossible", error.message);
      return { ok: false as const, calls: [] as LiveCall[], message: "Lecture des appels impossible." };
    }

    const sids = (rows ?? []).map((row) => row.call_sid);
    const { data: messages } = sids.length
      ? await context.supabase
          .from("call_messages")
          .select("call_sid, role, content, created_at")
          .in("call_sid", sids)
          .order("created_at", { ascending: true })
      : { data: [] };

    const calls: LiveCall[] = (rows ?? []).map((row) => ({
      callSid: row.call_sid,
      from: row.from_number ?? "—",
      to: row.to_number ?? "—",
      direction: row.direction,
      status: row.status,
      summary: row.summary ?? "",
      startedAt: row.started_at,
      durationSeconds: row.duration_seconds,
      transcript: (messages ?? [])
        .filter((message) => message.call_sid === row.call_sid)
        .map((message) => ({
          role: message.role,
          content: message.content,
          createdAt: message.created_at,
        })),
    }));

    return { ok: true as const, calls, message: "" };
  });
