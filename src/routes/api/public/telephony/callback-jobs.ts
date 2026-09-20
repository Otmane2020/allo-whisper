import { createFileRoute } from "@tanstack/react-router";

import { validGatewaySecret } from "@/lib/voice-tool-validation";

const authorized = (request: Request) => {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]);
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
          const { data, error } = await supabaseAdmin.rpc("claim_gateway_callback", {
            p_line_phone: body.linePhone,
          });
          if (error) {
            console.error("[callback-jobs] claim failed", error.message);
            return Response.json({ ok: false, error: "File de rappels indisponible" }, { status: 503 });
          }
          const job = data?.[0];
          return Response.json({
            ok: true,
            job: job ? { id: job.id, to: job.target_phone, phoneNumber: job.line_phone } : null,
          });
        }

        if (body?.action === "complete" && body.id) {
          const { error } = await supabaseAdmin
            .from("gateway_callback_jobs")
            .update({
              status: body.ok ? "completed" : "failed",
              error: body.ok ? null : (body.error ?? "Échec de la passerelle").slice(0, 500),
              completed_at: new Date().toISOString(),
            })
            .eq("id", body.id)
            .eq("status", "processing");
          if (error) return Response.json({ ok: false }, { status: 503 });
          return Response.json({ ok: true });
        }

        return Response.json({ ok: false, error: "Action invalide" }, { status: 400 });
      },
    },
  },
});
