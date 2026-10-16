import { createFileRoute } from "@tanstack/react-router";
import { validGatewaySecret } from "@/lib/voice-tool-validation";

export const Route = createFileRoute("/api/public/telephony/report-mails")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        if (!validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]))
          return Response.json({ ok: false, error: "Non autorisé" }, { status: 401 });
        try {
          const { runCallReportMailTick } = await import("@/lib/call-report-mail.server");
          const result = await runCallReportMailTick();
          return Response.json(result);
        } catch (cause) {
          console.error("[call-mail] worker indisponible", cause instanceof Error ? cause.message : "unknown");
          return Response.json({ ok: false, error: "Notifications indisponibles ; nouvel essai automatique." }, { status: 503 });
        }
      },
    },
  },
});
