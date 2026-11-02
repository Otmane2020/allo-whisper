import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type GatewayHeartbeat = {
  asteriskOk: boolean;
  ovhRegistered: boolean;
  deepgramOk: boolean;
  lastCallId: string | null;
  lastCallAt: string | null;
  updatedAt: string;
  diagnostics: Record<string, string | number | boolean | null>;
};

export type GatewayDiagnostic = { label: string; ok: boolean | null; detail: string };

/**
 * État de la passerelle vocale de l'entreprise connectée : dernier signal reçu
 * via le webhook voice-events (événement gateway_status), dernier appel et
 * diagnostic détaillé des prérequis.
 */
export const getGatewayStatus = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const [statusResult, callResult, configResult] = await Promise.all([
      supabase.from("gateway_status").select("*").eq("business_id", userId).maybeSingle(),
      supabase
        .from("calls")
        .select("call_sid, from_number, status, duration_seconds, started_at, summary")
        .eq("business_id", userId)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("telephony_configs")
        .select("ovh_number")
        .eq("business_id", userId)
        .maybeSingle(),
    ]);

    if (statusResult.error || callResult.error || configResult.error) {
      console.error(
        "[gateway] lecture partielle",
        statusResult.error?.message ?? "",
        callResult.error?.message ?? "",
        configResult.error?.message ?? "",
      );
    }

    const row = statusResult.data;
    const heartbeat: GatewayHeartbeat | null = row
      ? {
          asteriskOk: row.asterisk_ok,
          ovhRegistered: row.ovh_registered,
          deepgramOk: row.deepgram_ok,
          lastCallId: row.last_call_id,
          lastCallAt: row.last_call_at,
          updatedAt: row.updated_at,
          diagnostics: (row.diagnostics ?? {}) as Record<string, string | number | boolean | null>,
        }
      : null;

    const lastCall = callResult.data
      ? {
          callSid: callResult.data.call_sid,
          from: callResult.data.from_number ?? "—",
          status: callResult.data.status,
          startedAt: callResult.data.started_at,
          durationSeconds: callResult.data.duration_seconds,
          summary: callResult.data.summary ?? "",
        }
      : null;

    const lineNumber = configResult.data?.ovh_number ?? null;
    const secretConfigured = Boolean(process.env["VOICE_GATEWAY_SECRET"]);
    const heartbeatFresh =
      heartbeat !== null && Date.now() - new Date(heartbeat.updatedAt).getTime() < 3 * 60 * 1000;

    const diagnostics: GatewayDiagnostic[] = [
      {
        label: "Secret partagé de la passerelle",
        ok: secretConfigured,
        detail: secretConfigured
          ? "Le secret VOICE_GATEWAY_SECRET est enregistré côté AlloClient."
          : "Secret VOICE_GATEWAY_SECRET manquant : les appels de la passerelle seront refusés (401).",
      },
      {
        label: "Numéro téléphonique rattaché à votre entreprise",
        ok: Boolean(lineNumber),
        detail: lineNumber
          ? `Les appels vers ${lineNumber} seront associés à votre entreprise.`
          : "Renseignez votre numéro dans Configuration → Téléphonie pour que la passerelle identifie votre entreprise.",
      },
      {
        label: "Signal de la passerelle",
        ok: heartbeat === null ? null : heartbeatFresh,
        detail:
          heartbeat === null
            ? "Aucun signal reçu pour le moment : la passerelle n'est pas encore déployée ou n'a pas encore contacté AlloClient."
            : heartbeatFresh
              ? `Dernier signal il y a moins de 3 minutes (${new Date(heartbeat.updatedAt).toLocaleString("fr-FR")}).`
              : `Dernier signal le ${new Date(heartbeat.updatedAt).toLocaleString("fr-FR")} : la passerelle semble arrêtée.`,
      },
    ];

    const gatewayUrl = process.env["VOICE_GATEWAY_URL"];
    if (gatewayUrl) {
      try {
        const response = await fetch(`${gatewayUrl.replace(/\/+$/, "")}/health`, {
          signal: AbortSignal.timeout(5000),
          redirect: "error",
        });
        const payload = (await response.json().catch(() => null)) as {
          asterisk_ari?: boolean;
        } | null;
        const valid = response.ok && typeof payload?.asterisk_ari === "boolean";
        diagnostics.push({
          label: "API de rappel configurée",
          ok: valid,
          detail: valid
            ? "L'adresse configurée côté AlloClient répond avec l'état réel de la passerelle."
            : `L'adresse configurée ne répond pas comme une passerelle : HTTP ${response.status}. Vérifiez VOICE_GATEWAY_URL (URL de base, sans /health ni /originate).`,
        });
      } catch {
        diagnostics.push({
          label: "API de rappel configurée",
          ok: false,
          detail:
            "L'adresse VOICE_GATEWAY_URL est inaccessible ou redirige depuis AlloClient. Vérifiez l'URL de base et le réseau.",
        });
      }
    }

    return { ok: true as const, heartbeat, lastCall, ovhNumber: lineNumber, diagnostics };
  });

// Normalisation française : 07XXXXXXXX, 00337XXXXXXXX et +337XXXXXXXX
// donnent tous +337XXXXXXXX (E.164).
function describeOriginateFailure(status: number, gatewayMessage?: string): string {
  if (gatewayMessage) return `Rappel refusé (HTTP ${status}) : ${gatewayMessage}`;
  if (status === 404) {
    return `Rappel refusé (HTTP 404). Vérifiez VOICE_GATEWAY_URL : URL de base de la passerelle, sans /health ni /originate.`;
  }
  if (status === 401) {
    return `Rappel refusé (HTTP 401). Le secret envoyé ne correspond pas à VOICE_GATEWAY_SECRET côté passerelle : vérifiez que les deux valeurs sont identiques.`;
  }
  if (status === 403) {
    return `Rappel refusé (HTTP 403). La passerelle AlloClient ne renvoie jamais ce code elle-même (401 pour un secret invalide) : un élément placé devant elle (reverse proxy, pare-feu téléphonique, protection Cloudflare/hébergeur) bloque la requête avant qu'elle n'atteigne le serveur. Vérifiez que VOICE_GATEWAY_URL est bien accessible publiquement en HTTPS depuis l'extérieur, sans protection d'accès (IP allowlist, Basic Auth, Cloudflare Access…) devant le port /originate.`;
  }
  return `Rappel refusé (HTTP ${status}). Vérifiez le diagnostic API de rappel ci-dessus.`;
}

const normalizeFrPhone = (value: string): string => {
  let digits = value.replace(/\D/g, "");
  // Tolère le "+33" affiché juste à côté du champ, tapé une seconde fois par
  // l'utilisateur (ex. "+33 07 59 70 37 78" en plus du préfixe déjà visible) :
  // on retire d'abord tout préfixe pays (00 33 / 33) avant de retirer un
  // éventuel 0 initial restant, quel que soit l'ordre dans lequel ils
  // apparaissent.
  if (digits.startsWith("0033")) digits = digits.slice(4);
  else if (digits.startsWith("33") && digits.length >= 11) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 9) return `+33${digits}`;
  return digits ? `+${digits}` : "";
};

const publicDemoRate = new Map<string, number[]>();
const PUBLIC_DEMO_WINDOW_MS = 60 * 60 * 1000;

function recentPublicDemoRequests(key: string) {
  const now = Date.now();
  const recent = (publicDemoRate.get(key) ?? []).filter(
    (timestamp) => now - timestamp < PUBLIC_DEMO_WINDOW_MS,
  );
  publicDemoRate.set(key, recent);
  return recent;
}

function canRequestPublicDemo(key: string, limit: number): boolean {
  return recentPublicDemoRequests(key).length < limit;
}

function recordPublicDemoRequest(key: string) {
  const recent = recentPublicDemoRequests(key);
  recent.push(Date.now());
  publicDemoRate.set(key, recent);
}

// Masque partiellement le numéro pour la table de prospection (jamais le
// numéro complet en clair côté superadmin) : "0759706312" -> "07 59 70 •• ••".
function maskPhoneForLog(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^33/, "0");
  if (digits.length < 6) return "•• •• •• •• ••";
  const groups = digits.match(/.{1,2}/g) ?? [];
  return groups.map((group, index) => (index < 3 ? group : "••")).join(" ");
}

type PublicDemoCallStatus = "ok" | "rate_limited" | "not_configured" | "failed";

/**
 * Journalise chaque tentative d'appel test public (succès, limite atteinte,
 * passerelle indisponible ou échec) pour le suivi de prospection superadmin.
 * N'affecte jamais la réponse envoyée à l'utilisateur : erreurs avalées.
 */
async function logPublicDemoCall(params: {
  phone: string;
  ip: string;
  status: PublicDemoCallStatus;
  message: string;
  email?: string;
}) {
  try {
    const { error } = await supabaseAdmin.from("public_demo_calls").insert({
      phone: maskPhoneForLog(params.phone),
      ip: params.ip,
      status: params.status,
      message: params.message,
      email: params.email || null,
    });
    if (error) console.error("[public-demo-call] journalisation impossible", error.message);
  } catch (error) {
    console.error(
      "[public-demo-call] journalisation impossible",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Numéro de démonstration que n'importe qui peut composer directement pour
 * entendre l'agent (deuxième option de test, en plus du rappel automatique).
 * Renvoie `phone: null` tant que PUBLIC_DEMO_INBOUND_NUMBER n'est pas
 * configuré côté serveur : la landing page masque alors cette option plutôt
 * que d'afficher un numéro factice.
 */
export const getPublicDemoInboundNumber = createServerFn({ method: "GET" }).handler(() => {
  const raw =
    process.env["PUBLIC_DEMO_INBOUND_NUMBER"]?.trim() ||
    process.env["PUBLIC_DEMO_PHONE_NUMBER"]?.trim();
  if (!raw) return { ok: true as const, phone: null };
  const phone = normalizeFrPhone(raw);
  if (!/^\+33[1-9]\d{8}$/.test(phone)) {
    console.error("[public-demo-number] Numéro de démonstration invalide");
    return { ok: true as const, phone: null };
  }
  return { ok: true as const, phone };
});

/**
 * Démo publique de la landing page.
 * Elle permet d'entendre réellement l'agent avant inscription, tout en limitant
 * les rappels par numéro et par adresse IP pour éviter l'abus de la ligne.
 */
export const requestPublicTestCall = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        phone: z.string().min(6).max(24),
        consent: z.literal(true),
        website: z.string().max(0).optional(),
        // Optionnel : la landing promet "sans inscription", donc on ne le
        // rend jamais obligatoire. Quand il est fourni, il permet de relier
        // plus tard cette démonstration à un compte créé avec le même e-mail.
        email: z.string().trim().email().max(200).optional().or(z.literal("")),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const phone = normalizeFrPhone(data.phone);
    const email = data.email?.trim() || undefined;

    const request = getRequest();
    const forwarded = request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const ip =
      forwarded ||
      request?.headers.get("x-real-ip") ||
      request?.headers.get("cf-connecting-ip") ||
      "unknown";

    const respond = <T extends { ok: boolean; message: string }>(
      status: PublicDemoCallStatus,
      result: T,
    ) => {
      void logPublicDemoCall({
        phone,
        ip,
        status,
        message: result.message,
        ...(email ? { email } : {}),
      });
      return result;
    };

    if (!/^\+33[1-9]\d{8}$/.test(phone)) {
      return respond("failed", {
        ok: false as const,
        message: "Entrez un numéro français valide, par exemple 06 12 34 56 78.",
      });
    }

    // Trois essais permettent de rappeler après un appel manqué ou un incident
    // de passerelle, tout en empêchant l'utilisation abusive de la ligne.
    if (!canRequestPublicDemo(`phone:${phone}`, 3)) {
      return respond("rate_limited", {
        ok: false as const,
        message:
          "Ce numéro a déjà lancé trois démonstrations durant la dernière heure. Réessayez un peu plus tard.",
      });
    }
    if (!canRequestPublicDemo(`ip:${ip}`, 10)) {
      return respond("rate_limited", {
        ok: false as const,
        message: "Trop de demandes de test depuis cette connexion. Réessayez plus tard.",
      });
    }

    const demoPhoneNumber =
      process.env["PUBLIC_DEMO_PHONE_NUMBER"] ||
      process.env["PUBLIC_DEMO_téléphonique_NUMBER"] ||
      "+33185099115";
    if (!process.env["VOICE_GATEWAY_SECRET"]) {
      return respond("not_configured", {
        ok: false as const,
        message:
          "La démonstration téléphonique est momentanément indisponible. Réessayez dans quelques instants.",
      });
    }

    try {
      const suffix = demoPhoneNumber.replace(/\D/g, "").slice(-9);
      const { data: configs, error: configError } = await supabaseAdmin
        .from("telephony_configs")
        .select("business_id, ovh_number")
        .not("ovh_number", "is", null);
      const business = configs?.find(
        (row) => row.ovh_number?.replace(/\D/g, "").slice(-9) === suffix,
      );
      if (configError || !business) {
        return respond("not_configured", {
          ok: false as const,
          message:
            "Ligne de démonstration inconnue. Vous pouvez tester l'agent immédiatement dans la démo vocale.",
        });
      }
      const callId = `callback:${crypto.randomUUID()}`;
      const { error } = await supabaseAdmin.from("calls").insert({
        call_sid: callId,
        business_id: business.business_id,
        direction: "outbound_demo",
        from_number: demoPhoneNumber,
        to_number: phone,
        status: "callback_pending",
        summary: email
          ? `Rappel de démonstration en attente (e-mail : ${email})`
          : "Rappel de démonstration en attente",
      });
      if (error) throw error;

      recordPublicDemoRequest(`phone:${phone}`);
      recordPublicDemoRequest(`ip:${ip}`);

      return respond("ok", {
        ok: true as const,
        callId,
        message: "Demande enregistrée. La passerelle prépare votre appel.",
      });
    } catch (error) {
      console.error(
        "[public-demo-call] queue request failed",
        error instanceof Error ? error.message : error,
      );
      return respond("failed", {
        ok: false as const,
        message:
          "Le rappel téléphonique est temporairement indisponible. Vous pouvez tester l'agent immédiatement dans la démo vocale.",
      });
    }
  });

/**
 * Confirme publiquement l'acheminement d'une demande de démonstration à partir
 * de son identifiant aléatoire. Aucune donnée personnelle n'est retournée.
 */
export const getPublicDemoCallStatus = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ callId: z.string().regex(/^callback:[0-9a-f-]{36}$/i) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { data: call, error } = await supabaseAdmin
      .from("calls")
      .select("status, summary, business_id, created_at, started_at, duration_seconds, ended_at")
      .eq("call_sid", data.callId)
      .maybeSingle();

    if (error || !call) {
      return {
        ok: false as const,
        state: "unknown" as const,
        message: "État du rappel indisponible.",
      };
    }
    if (call.status === "callback_failed") {
      return {
        ok: false as const,
        state: "failed" as const,
        message: "L'appel n'a pas pu être lancé. Réessayez dans quelques instants.",
      };
    }
    if (call.status === "termine") {
      const duration =
        typeof call.duration_seconds === "number" && call.duration_seconds >= 0
          ? ` après ${call.duration_seconds} s`
          : "";
      return {
        ok: true as const,
        state: "ended" as const,
        message: `L'appel est terminé${duration}.`,
      };
    }
    if (call.status === "en_cours") {
      return {
        ok: true as const,
        state: "live" as const,
        message: "Vous êtes actuellement en ligne avec Olivia.",
      };
    }
    if (call.status === "callback_dispatched") {
      // started_at est remis à l'heure d'expédition par le worker. Le temps
      // passé normalement dans la file ne doit jamais compter comme un
      // échec de sonnerie.
      const dispatchedAt = call.started_at ?? call.created_at;
      const dispatchedForMs = Date.now() - new Date(dispatchedAt).getTime();
      if (Number.isFinite(dispatchedForMs) && dispatchedForMs > 120_000) {
        return {
          ok: false as const,
          state: "stalled" as const,
          message:
            "L'appel a quitté la file mais n'a pas pu être connecté. Vous pouvez réessayer.",
        };
      }
      return {
        ok: true as const,
        state: "dispatched" as const,
        message: "AlloClient compose votre numéro. Votre téléphone devrait sonner.",
      };
    }
    if (call.status === "callback_processing") {
      return {
        ok: true as const,
        state: "processing" as const,
        message: "Votre appel quitte la file. AlloClient prépare la composition de votre numéro.",
      };
    }

    // callback_pending = attente normale. Une conversation peut durer
    // plusieurs minutes : ne jamais transformer cette attente en erreur après
    // 20 secondes. On expose la position FIFO pour que la landing explique
    // clairement ce qui se passe.
    let queuePosition = 1;
    if (call.business_id) {
      const { count } = await supabaseAdmin
        .from("calls")
        .select("call_sid", { count: "exact", head: true })
        .eq("business_id", call.business_id)
        .eq("status", "callback_pending")
        .lt("created_at", call.created_at);
      queuePosition = Math.max(1, Number(count ?? 0) + 1);
    }
    return {
      ok: true as const,
      state: "queued" as const,
      queuePosition,
      message:
        queuePosition === 1
          ? "Un appel est déjà en cours. Vous êtes le prochain dans la file : Olivia vous appelle automatiquement dès que la ligne se libère."
          : `Un appel est déjà en cours. Vous êtes en position ${queuePosition} dans la file : votre appel sera lancé automatiquement.`,
    };
  });

/**
 * Bouton « Être rappelé » : AlloClient demande à la passerelle (endpoint
 * /originate, protégé par le secret partagé) de composer le téléphone de
 * l'utilisateur via la ligne téléphonique configurée. Une fois décroché, l'appel suit le parcours
 * d'un appel entrant classique : l'agent IA accueille et converse.
 */
export const requestTestCall = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) => z.object({ phone: z.string().min(6).max(20) }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const secret = process.env["VOICE_GATEWAY_SECRET"];
    if (!secret) {
      return {
        ok: false as const,
        message: "La passerelle n'est pas configurée côté AlloClient.",
      };
    }

    const phone = normalizeFrPhone(data.phone);
    if (!/^\+\d{10,14}$/.test(phone)) {
      return { ok: false as const, message: "Numéro invalide. Exemple : 07 12 34 56 78." };
    }

    const configResult = await supabase
      .from("telephony_configs")
      .select("ovh_number")
      .eq("business_id", userId)
      .maybeSingle();
    const ovhNumber = configResult.data?.ovh_number ?? null;
    if (!ovhNumber) {
      return { ok: false as const, message: "Ajoutez d'abord votre ligne téléphonique." };
    }

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("calls").insert({
        call_sid: `callback:${crypto.randomUUID()}`,
        business_id: userId,
        direction: "outbound_test",
        from_number: ovhNumber,
        to_number: phone,
        status: "callback_pending",
        summary: "Rappel de test en attente",
      });
      if (error) throw error;
      return {
        ok: true as const,
        message: `Demande envoyée vers ${phone}. Votre téléphone va sonner dans quelques secondes.`,
      };
    } catch {
      return {
        ok: false as const,
        message: "Le rappel n'a pas pu être planifié. Réessayez dans quelques instants.",
      };
    }
  });

/**
 * Appel de courtoisie : l'agent appelle le commerçant lui-même (pas
 * ses clients) peu après son inscription pour se présenter, comprendre son
 * activité et l'aider à bien configurer AlloClient. Même mécanisme que
 * requestTestCall (endpoint /originate de la passerelle), mais avec
 * callPurpose="onboarding_courtesy" pour que la passerelle choisisse la
 * persona d'accueil dédiée plutôt que l'agent SAV habituel.
 */
export const requestOnboardingCourtesyCall = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) => z.object({ phone: z.string().min(6).max(20) }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const gatewayUrl = process.env["VOICE_GATEWAY_URL"];
    const secret = process.env["VOICE_GATEWAY_SECRET"];
    if (!gatewayUrl || !secret) {
      return {
        ok: false as const,
        message: "L'adresse de la passerelle n'est pas configurée côté AlloClient.",
      };
    }

    const phone = normalizeFrPhone(data.phone);
    if (!/^\+\d{10,14}$/.test(phone)) {
      return { ok: false as const, message: "Numéro invalide. Exemple : 07 12 34 56 78." };
    }

    const configResult = await supabase
      .from("telephony_configs")
      .select("ovh_number")
      .eq("business_id", userId)
      .maybeSingle();
    const ovhNumber = configResult.data?.ovh_number ?? null;

    try {
      const response = await fetch(`${gatewayUrl.replace(/\/+$/, "")}/originate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          to: phone,
          ovhNumber,
          businessId: userId,
          callPurpose: "onboarding_courtesy",
        }),
        signal: AbortSignal.timeout(10000),
      });
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        return {
          ok: false as const,
          message: describeOriginateFailure(response.status, payload.message),
        };
      }
      return {
        ok: true as const,
        message: `Votre agent vous appelle : décrochez pour faire connaissance et terminer sa configuration.`,
      };
    } catch {
      return {
        ok: false as const,
        message: "Passerelle injoignable : vérifiez qu'elle est démarrée sur votre serveur.",
      };
    }
  });

/**
 * Test vocal Deepgram immédiat depuis le navigateur : le micro est enregistré
 * quelques secondes, l'audio est transcrit côté serveur (STT nova-3, français)
 * puis une réponse parlée est synthétisée (TTS aura). La clé Deepgram ne
 * quitte jamais le serveur.
 */
export const testDeepgramVoice = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) =>
    z
      .object({
        audio: z.string().min(50).max(8_000_000),
        mimeType: z.string().min(3).max(100),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env["DEEPGRAM_API_KEY"];
    if (!apiKey) {
      return {
        ok: false as const,
        transcript: "",
        audio: "",
        message: "La clé Deepgram n'est pas configurée.",
      };
    }

    let transcript = "";
    try {
      const sttResponse = await fetch(
        "https://api.deepgram.com/v1/listen?model=nova-3&language=fr&smart_format=true",
        {
          method: "POST",
          headers: { Authorization: `Token ${apiKey}`, "Content-Type": data.mimeType },
          body: Buffer.from(data.audio, "base64"),
        },
      );
      if (!sttResponse.ok) {
        console.error("[gateway-test] transcription refusée", sttResponse.status);
        return {
          ok: false as const,
          transcript: "",
          audio: "",
          message: "Deepgram n'a pas pu transcrire l'audio.",
        };
      }
      const sttJson = (await sttResponse.json()) as {
        results?: { channels?: { alternatives?: { transcript?: string }[] }[] };
      };
      transcript = sttJson.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
    } catch (error) {
      console.error(
        "[gateway-test] transcription impossible",
        error instanceof Error ? error.message : error,
      );
      return {
        ok: false as const,
        transcript: "",
        audio: "",
        message: "Deepgram est injoignable. Réessayez.",
      };
    }

    const replyText = transcript
      ? `Test réussi. Je vous ai entendu dire : ${transcript}`
      : "La connexion Deepgram fonctionne, mais je n'ai rien entendu. Parlez plus près du micro.";

    try {
      const ttsResponse = await fetch(
        "https://api.deepgram.com/v1/speak?model=aura-2-agathe-fr&encoding=mp3",
        {
          method: "POST",
          headers: { Authorization: `Token ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ text: replyText }),
        },
      );
      if (!ttsResponse.ok) {
        console.error("[gateway-test] synthèse refusée", ttsResponse.status);
        return {
          ok: true as const,
          transcript,
          audio: "",
          message: "Transcription réussie, mais la synthèse vocale a échoué.",
        };
      }
      const buffer = Buffer.from(await ttsResponse.arrayBuffer());
      return {
        ok: true as const,
        transcript,
        audio: `data:audio/mpeg;base64,${buffer.toString("base64")}`,
        message: "",
      };
    } catch (error) {
      console.error(
        "[gateway-test] synthèse impossible",
        error instanceof Error ? error.message : error,
      );
      return {
        ok: true as const,
        transcript,
        audio: "",
        message: "Transcription réussie, synthèse vocale indisponible.",
      };
    }
  });
