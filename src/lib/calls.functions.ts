import { createServerFn } from "@tanstack/react-start";

import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";
import { buildCallReport, type CallReport, type StoredCallOutcome } from "@/lib/call-report";

export type LiveCall = {
  callSid: string;
  from: string;
  to: string;
  direction: string;
  status: string;
  summary: string;
  report: CallReport;
  startedAt: string;
  durationSeconds: number | null;
  voicemail: { url: string; durationSeconds: number; listenedAt: string | null } | null;
  transcript: { role: string; content: string; createdAt: string }[];
};

/**
 * Journal des appels téléphoniques réels enregistrés par la passerelle vocale
 * (ligne téléphonique -> passerelle vocale -> moteur vocal -> webhook AlloClient).
 */
export const listLiveCalls = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const { data: rows, error } = await context.supabase
      .from("calls")
      .select(
        "call_sid, from_number, to_number, direction, status, summary, started_at, duration_seconds",
      )
      .eq("business_id", context.userId)
      .order("started_at", { ascending: false })
      .limit(25);

    if (error) {
      console.error("[calls] lecture des appels impossible", error.message);
      return {
        ok: false as const,
        calls: [] as LiveCall[],
        message: "Lecture des appels impossible.",
      };
    }

    const sids = (rows ?? []).map((row) => row.call_sid);
    const [{ data: messages }, { data: voicemails }] = sids.length
      ? await Promise.all([
          context.supabase
          .from("call_messages")
          .select("call_sid, role, content, created_at")
          .in("call_sid", sids)
          .order("created_at", { ascending: true }),
          context.supabase
            .from("voicemail_messages")
            .select("call_sid,recording_path,duration_seconds,listened_at")
            .in("call_sid", sids),
        ])
      : [{ data: [] }, { data: [] }];

    const voicemailUrls = new Map<string, string>();
    await Promise.all((voicemails ?? []).map(async (message) => {
      const { data } = await context.supabase.storage
        .from("voicemail-recordings")
        .createSignedUrl(message.recording_path, 900);
      if (data?.signedUrl) voicemailUrls.set(message.call_sid, data.signedUrl);
    }));

    // Événements de fin d'appel : lecture serveur uniquement, après la vérification
    // d'appartenance des appels au compte authentifié. Aucune donnée d'une autre entreprise.
    const reportsByCall = new Map<string, StoredCallOutcome>();
    if (sids.length) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: eventRows, error: eventError } = await supabaseAdmin
          .from("voice_learning_events")
          .select("call_id,payload,created_at")
          .eq("business_id", context.userId)
          .eq("event_type", "call_ended")
          .in("call_id", sids)
          .order("created_at", { ascending: false })
          .limit(100);
        if (eventError) throw eventError;
        for (const event of eventRows ?? []) {
          if (reportsByCall.has(event.call_id)) continue;
          const payload = event.payload;
          const outcome = payload && typeof payload === "object" && !Array.isArray(payload)
            ? payload["service_outcome"]
            : null;
          if (outcome && typeof outcome === "object" && !Array.isArray(outcome)) {
            reportsByCall.set(event.call_id, outcome as StoredCallOutcome);
          }
        }
      } catch (error) {
        // Un compte rendu manquant ne doit jamais bloquer le journal des appels.
        console.warn("[calls] comptes rendus indisponibles", error instanceof Error ? error.message : error);
      }
    }

    const calls: LiveCall[] = (rows ?? []).map((row) => ({
      callSid: row.call_sid,
      from: row.from_number ?? "—",
      to: row.to_number ?? "—",
      direction: row.direction,
      status: row.status,
      summary: row.summary ?? "",
      report: buildCallReport({
        status: row.status,
        summary: row.summary ?? "",
        transcript: (messages ?? [])
          .filter(message => message.call_sid === row.call_sid)
          .map(message => ({ role: message.role, content: message.content })),
        outcome: reportsByCall.get(row.call_sid) ?? null,
      }),
      startedAt: row.started_at,
      durationSeconds: row.duration_seconds,
      voicemail: (() => {
        const message = (voicemails ?? []).find((item) => item.call_sid === row.call_sid);
        const url = voicemailUrls.get(row.call_sid);
        return message && url ? { url, durationSeconds: message.duration_seconds, listenedAt: message.listened_at } : null;
      })(),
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
