import { createFileRoute } from "@tanstack/react-router";

import { validGatewaySecret } from "@/lib/voice-tool-validation";

const authorized = (request: Request) => {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]);
};

const readPublicDemoContext = (summary?: string | null) => {
  const prefix = "PUBLIC_DEMO_CONTEXT:";
  if (!summary?.startsWith(prefix)) return { firstName: null, activity: null };
  try {
    const value = JSON.parse(summary.slice(prefix.length)) as {
      firstName?: string;
      activity?: string;
    };
    return {
      firstName: typeof value.firstName === "string" ? value.firstName.trim().slice(0, 60) : null,
      activity: typeof value.activity === "string" ? value.activity.trim().slice(0, 120) : null,
    };
  } catch {
    return { firstName: null, activity: null };
  }
};

export const Route = createFileRoute("/api/public/telephony/callback-jobs")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!authorized(request)) return Response.json({ ok: false }, { status: 401 });

        const body = (await request.json().catch(() => null)) as
          | { action?: string; linePhone?: string; id?: string; ok?: boolean; error?: string }
          | null;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        if (body?.action === "claim") {
          if (!body.linePhone) return Response.json({ ok: false, error: "Ligne manquante" }, { status: 400 });
          const suffix = body.linePhone.replace(/\D/g, "").slice(-9);
          const { data: configs, error: configError } = await supabaseAdmin
            .from("telephony_configs")
            .select("business_id, ovh_number")
            .not("ovh_number", "is", null);
          const business = configs?.find(
            (row) => row.ovh_number?.replace(/\D/g, "").slice(-9) === suffix,
          );
          if (configError || !business) return Response.json({ ok: false, error: "Ligne inconnue" }, { status: 404 });

          const { data: job, error } = await supabaseAdmin
            .from("calls")
            .select("call_sid, business_id, direction, to_number, from_number, summary")
            .eq("business_id", business.business_id)
            .eq("status", "callback_pending")
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle();
          if (error) {
            console.error("[callback-jobs] read failed", error.message);
            return Response.json({ ok: false, error: "File de rappels indisponible" }, { status: 503 });
          }
          if (job) {
            const { error: claimError } = await supabaseAdmin
              .from("calls")
              .update({ status: "callback_processing" })
              .eq("call_sid", job.call_sid)
              .eq("status", "callback_pending");
            if (claimError) return Response.json({ ok: false, error: "File de rappels indisponible" }, { status: 503 });
          }
          const publicDemoContext = job ? readPublicDemoContext(job.summary) : null;
          return Response.json({
            ok: true,
            job: job
              ? {
                  id: job.call_sid,
                  businessId: job.business_id,
                  to: job.to_number,
                  phoneNumber: job.from_number,
                  prospectId: job.call_sid.startsWith("prospect:") ? job.call_sid.split(":")[1] || null : null,
                  leadName: publicDemoContext?.firstName ?? null,
                  leadActivity: publicDemoContext?.activity ?? null,
                  callPurpose:
                    job.call_sid.startsWith("prospect:")
                      ? "cold_prospecting"
                      : job.direction === "outbound_demo"
                        ? "public_prospecting"
                        : null,
                }
              : null,
          });
        }

        if (body?.action === "complete" && body.id) {
          const { error } = await supabaseAdmin
            .from("calls")
            .update({
              status: body.ok ? "callback_dispatched" : "callback_failed",
              summary: body.ok ? "Rappel transmis à la passerelle" : (body.error ?? "Échec de la passerelle").slice(0, 500),
              ended_at: new Date().toISOString(),
            })
            .eq("call_sid", body.id)
            .eq("status", "callback_processing");
          if (error) return Response.json({ ok: false }, { status: 503 });
          return Response.json({ ok: true });
        }

        return Response.json({ ok: false, error: "Action invalide" }, { status: 400 });
      },
    },
  },
});
