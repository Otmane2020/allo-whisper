import { createFileRoute } from "@tanstack/react-router";
import type { ResendReceivedEvent } from "@/lib/resend-inbound.server";

/** Événement email.received signé par Resend, réception et notification idempotentes. */
export const Route = createFileRoute("/api/public/resend-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text();
        if (rawBody.length > 100_000) return new Response("Payload too large", { status: 413 });
        const secret = process.env["RESEND_WEBHOOK_SECRET"]?.trim();
        if (!secret) return new Response("Webhook not configured", { status: 503 });
        const { verifyResendWebhook, formatResendReceivedNotification } =
          await import("@/lib/resend-inbound.server");
        if (!verifyResendWebhook(rawBody, request.headers, secret)) {
          return new Response("Invalid webhook signature", { status: 400 });
        }

        let event: { type?: string; data?: ResendReceivedEvent["data"] };
        try { event = JSON.parse(rawBody); }
        catch { return new Response("Invalid JSON", { status: 400 }); }
        if (event.type !== "email.received") return Response.json({ received: true, skipped: true });

        const data = event.data;
        if (!data || typeof data.email_id !== "string" ||
            !/^[a-zA-Z0-9_-]{8,128}$/.test(data.email_id) ||
            typeof data.from !== "string" || data.from.length > 400 ||
            typeof data.subject !== "string" || data.subject.length > 500 ||
            !Array.isArray(data.to) || data.to.length === 0 || data.to.length > 20 ||
            !data.to.every((value) => typeof value === "string" && value.length <= 320)) {
          return new Response("Invalid inbound event", { status: 400 });
        }
        const resendKey = process.env["RESEND_API_KEY"]?.trim();
        if (!resendKey) return new Response("Resend API not configured", { status: 503 });

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const db = supabaseAdmin as any;
          let { data: stored, error: lookupError } = await db.from("admin_emails")
            .select("id,notification_sent_at").eq("provider_email_id", data.email_id).maybeSingle();
          if (lookupError) {
            console.error("[resend-webhook] lookup failed", lookupError.code);
            return new Response("Storage error", { status: 503 });
          }

          if (!stored) {
            // Le webhook ne fournit pas le texte : récupérer le message via l'API Receiving.
            const response = await fetch(
              "https://api.resend.com/emails/receiving/" + encodeURIComponent(data.email_id),
              {
                headers: { Authorization: "Bearer " + resendKey },
                signal: AbortSignal.timeout(10_000),
              },
            );
            if (!response.ok) {
              console.error("[resend-webhook] receiving API failed", response.status);
              return new Response("Cannot retrieve inbound email", { status: 503 });
            }
            const incoming = (await response.json()) as { text?: string | null; html?: string | null };
            const body = typeof incoming.text === "string" && incoming.text.trim()
              ? incoming.text.slice(0, 50000)
              : typeof incoming.html === "string"
                ? incoming.html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
                    .replace(/<br\s*\/?>|<\/(p|div|li)>/gi, "\n")
                    .replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
                    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").slice(0, 50000)
                : "(Aucun contenu texte disponible)";
            const attachments = Array.isArray(data.attachments)
              ? data.attachments.slice(0, 30).map((value) => {
                  const item = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
                  return {
                    id: typeof item.id === "string" ? item.id.slice(0, 128) : undefined,
                    filename: typeof item.filename === "string" ? item.filename.slice(0, 200) : "Pièce jointe",
                    content_type: typeof item.content_type === "string" ? item.content_type.slice(0, 100) : undefined,
                  };
                })
              : [];
            const { data: inserted, error: insertError } = await db.from("admin_emails").upsert({
              provider_email_id: data.email_id,
              direction: "inbound",
              sender_address: data.from,
              recipient_addresses: data.to,
              subject: data.subject || "(sans objet)",
              body_text: body,
              message_id: data.message_id ?? null,
              attachments,
              send_status: "received",
              is_read: false,
              received_at: data.created_at && !Number.isNaN(Date.parse(data.created_at))
                ? data.created_at : new Date().toISOString(),
            }, { onConflict: "provider_email_id", ignoreDuplicates: true })
              .select("id,notification_sent_at").maybeSingle();
            if (insertError) {
              console.error("[resend-webhook] store failed", insertError.code);
              return new Response("Storage error", { status: 503 });
            }
            stored = inserted;
            if (!stored) {
              const result = await db.from("admin_emails").select("id,notification_sent_at")
                .eq("provider_email_id", data.email_id).maybeSingle();
              if (result.error || !result.data) return new Response("Storage error", { status: 503 });
              stored = result.data;
            }
          }

          if (stored.notification_sent_at) return Response.json({ received: true, duplicate: true });

          const { SUPPORT_FORWARD_TO, sendEmail } = await import("@/lib/email.server");
          // On évite de notifier un email administrateur qui serait lui-même la boîte entrante.
          if (!data.to.some((x) => x.toLowerCase() === SUPPORT_FORWARD_TO.toLowerCase())) {
            const { data: message, error } = await db.from("admin_emails")
              .select("body_text").eq("id", stored.id).maybeSingle();
            if (error || !message) return new Response("Storage error", { status: 503 });
            const notice = formatResendReceivedNotification(
              { type: "email.received", data },
              message.body_text,
            );
            const result = await sendEmail({
              to: SUPPORT_FORWARD_TO,
              ...notice,
              label: "inbound-email-notification",
              idempotencyKey: "resend-inbound-" + data.email_id,
            });
            if (!result.ok) {
              console.error("[resend-webhook] notice failed", result.error);
              return new Response("Notification failed", { status: 503 });
            }
          }
          const { error: statusError } = await db.from("admin_emails")
            .update({ notification_sent_at: new Date().toISOString() }).eq("id", stored.id);
          if (statusError) return new Response("Notification status error", { status: 503 });
          return Response.json({ received: true, stored: true });
        } catch (error) {
          console.error("[resend-webhook] processing failed", error instanceof Error ? error.name : "unknown");
          return new Response("Processing error", { status: 503 });
        }
      },
    },
  },
});
