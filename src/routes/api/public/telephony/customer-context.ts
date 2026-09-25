import { createFileRoute } from "@tanstack/react-router";

import { validGatewaySecret } from "@/lib/voice-tool-validation";

const authorized = (request: Request) => {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]);
};

const compact = (value: unknown, max = 500) =>
  String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export const Route = createFileRoute("/api/public/telephony/customer-context")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) return Response.json({ ok: false }, { status: 401 });
        const url = new URL(request.url);
        const businessId = url.searchParams.get("businessId") ?? "";
        const phone = url.searchParams.get("phone") ?? "";
        if (!/^[0-9a-fA-F-]{36}$/.test(businessId)) {
          return Response.json({ ok: false, error: "Entreprise invalide" }, { status: 400 });
        }
        const digits = phone.replace(/\D/g, "");
        if (digits.length < 9) return Response.json({ ok: true, customer: null });
        const suffix = digits.slice(-9);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const [{ data: calls }, { data: callbacks }, { data: appointments }] = await Promise.all([
          supabaseAdmin
            .from("calls")
            .select("call_sid,summary,status,started_at,duration_seconds")
            .eq("business_id", businessId)
            .like("from_number", `%${suffix}`)
            .order("started_at", { ascending: false })
            .limit(3),
          supabaseAdmin
            .from("callback_requests")
            .select("reason,created_at")
            .eq("business_id", businessId)
            .like("phone", `%${suffix}`)
            .order("created_at", { ascending: false })
            .limit(3),
          supabaseAdmin
            .from("customer_voice_appointments")
            .select("reason,status,requested_at,created_at")
            .eq("business_id", businessId)
            .like("phone", `%${suffix}`)
            .order("created_at", { ascending: false })
            .limit(3),
        ]);

        const callSids = (calls ?? []).map((row) => row.call_sid).filter(Boolean);
        const { data: messages } = callSids.length
          ? await supabaseAdmin
              .from("call_messages")
              .select("call_sid,role,content,created_at")
              .in("call_sid", callSids)
              .order("created_at", { ascending: false })
              .limit(24)
          : { data: [] };

        const recentCalls = (calls ?? [])
          .filter((row) => row.summary || (messages ?? []).some((message) => message.call_sid === row.call_sid))
          .map((row) => ({
            at: row.started_at,
            status: row.status,
            durationSeconds: row.duration_seconds,
            summary: compact(row.summary, 700),
            messages: (messages ?? [])
              .filter((message) => message.call_sid === row.call_sid)
              .slice(0, 6)
              .reverse()
              .map((message) => ({
                role: message.role === "assistant" ? "assistant" : "user",
                content: compact(message.content, 280),
              }))
              .filter((message) => message.content),
          }));

        const recentCallbacks = (callbacks ?? []).map((row) => ({
          at: row.created_at,
          reason: compact(row.reason, 400),
        }));

        const recentAppointments = (appointments ?? []).map((row) => ({
          at: row.created_at,
          requestedAt: compact(row.requested_at, 120),
          status: compact(row.status, 80),
          reason: compact(row.reason, 400),
        }));

        const hasHistory =
          recentCalls.length > 0 || recentCallbacks.length > 0 || recentAppointments.length > 0;

        return Response.json({
          ok: true,
          customer: hasHistory
            ? {
                phoneSuffix: suffix,
                recentCalls,
                recentCallbacks,
                recentAppointments,
              }
            : null,
        });
      },
    },
  },
});
