import { createFileRoute } from "@tanstack/react-router";
import type { ResendReceivedEvent } from "@/lib/resend-inbound.server";

/**
 * Resend Dashboard > Webhooks > email.received
 * Endpoint public, authentifié uniquement par la signature Svix de Resend.
 */
export const Route = createFileRoute("/api/public/resend-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text();
        if (rawBody.length > 100_000) return new Response("Payload too large", { status: 413 });

        const signingSecret = process.env["RESEND_WEBHOOK_SECRET"]?.trim();
        if (!signingSecret) return new Response("Webhook not configured", { status: 503 });

        const { verifyResendWebhook, formatResendReceivedNotification } =
          await import("@/lib/resend-inbound.server");
        if (!verifyResendWebhook(rawBody, request.headers, signingSecret)) {
          return new Response("Invalid webhook signature", { status: 400 });
        }

        let event: { type?: string; data?: ResendReceivedEvent["data"] };
        try {
          event = JSON.parse(rawBody);
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }

        if (event.type !== "email.received") {
          return Response.json({ received: true, skipped: true });
        }

        const data = event.data;
        if (!data || typeof data.email_id !== "string" ||
            !/^[a-zA-Z0-9_-]{8,128}$/.test(data.email_id) ||
            typeof data.from !== "string" ||
            typeof data.subject !== "string" ||
            !Array.isArray(data.to) || !data.to.every((x) => typeof x === "string")) {
          return new Response("Invalid inbound email event", { status: 400 });
        }

        const resendKey = process.env["RESEND_API_KEY"]?.trim();
        if (!resendKey) return new Response("Resend API not configured", { status: 503 });

        try {
          // Le webhook ne contient que les métadonnées, pas le corps du message.
          const response = await fetch(
            "https://api.resend.com/emails/receiving/" + encodeURIComponent(data.email_id),
            {
              headers: { Authorization: "Bearer " + resendKey },
              signal: AbortSignal.timeout(10_000),
            },
          );
          if (!response.ok) {
            console.error("[resend-webhook] receiving fetch failed", response.status);
            return new Response("Cannot retrieve inbound email", { status: 503 });
          }
          const received = (await response.json()) as { text?: string | null };
          const { sendEmail, SUPPORT_FORWARD_TO } = await import("@/lib/email.server");
          const message = formatResendReceivedNotification(
            { type: "email.received", data },
            typeof received.text === "string" ? received.text : null,
          );
          const sent = await sendEmail({
            to: SUPPORT_FORWARD_TO,
            ...message,
            label: "resend-email-received",
            idempotencyKey: "resend-inbound-" + data.email_id,
          });
          if (!sent.ok) {
            console.error("[resend-webhook] admin alert failed", sent.error);
            return new Response("Notification failed", { status: 503 });
          }

          return Response.json({ received: true });
        } catch (error) {
          console.error("[resend-webhook] process failed", error instanceof Error ? error.message : "unknown");
          return new Response("Processing error", { status: 503 });
        }
      },
    },
  },
});
