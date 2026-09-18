import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

/**
 * Journal des appels téléphoniques réels enregistrés par la passerelle vocale
 * (ligne OVH SIP -> Asterisk/Node.js -> Deepgram Voice Agent -> webhook AlloClient).
 */
export const listLiveCalls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
