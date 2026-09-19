import { createHmac, timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const eventSchema = z.object({
  id: z.string().min(3).max(255),
  type: z.string().min(3).max(120),
  data: z.object({ object: z.record(z.string(), z.unknown()) }),
});

function validStripeSignature(raw: string, header: string | null, secret: string) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((part) => part.split("=", 2))) as Record<string, string>;
  const timestamp = Number(parts["t"]);
  const signature = parts["v1"] ?? "";
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : null;
}

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["STRIPE_WEBHOOK_SECRET"];
        if (!secret) return Response.json({ error: "Webhook non configuré" }, { status: 503 });
        const raw = await request.text();
        if (!validStripeSignature(raw, request.headers.get("stripe-signature"), secret))
          return Response.json({ error: "Signature invalide" }, { status: 401 });
        let json: unknown;
        try {
          json = JSON.parse(raw);
        } catch {
          return Response.json({ error: "JSON invalide" }, { status: 400 });
        }
        const parsed = eventSchema.safeParse(json);
        if (!parsed.success) return Response.json({ error: "Événement invalide" }, { status: 400 });

        const { id, type, data } = parsed.data;
        const object = data.object;
        const metadata = (object["metadata"] ?? {}) as Record<string, unknown>;
        const userId = stringValue(metadata["user_id"]);
        const plan = stringValue(metadata["plan"]);
        const subscriptionId =
          type === "checkout.session.completed"
            ? stringValue(object["subscription"])
            : stringValue(object["id"]);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: known } = await supabaseAdmin.from("stripe_webhook_events").select("id").eq("id", id).maybeSingle();
        if (known) return Response.json({ received: true });

        if (userId && plan && subscriptionId && ["essentiel", "boutique", "volume"].includes(plan)) {
          const periodEnd = typeof object["current_period_end"] === "number"
            ? new Date(object["current_period_end"] * 1000).toISOString()
            : null;
          const { error } = await supabaseAdmin.from("subscriptions").upsert({
            user_id: userId,
            stripe_customer_id: stringValue(object["customer"]),
            stripe_subscription_id: subscriptionId,
            plan,
            status: type === "customer.subscription.deleted"
              ? "canceled"
              : stringValue(object["status"]) ?? (object["payment_status"] === "paid" ? "active" : "incomplete"),
            current_period_end: periodEnd,
            cancel_at_period_end: object["cancel_at_period_end"] === true,
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id" });
          if (error) return Response.json({ error: "Traitement impossible" }, { status: 500 });
        }
        const { error: eventError } = await supabaseAdmin.from("stripe_webhook_events").insert({ id, event_type: type });
        if (eventError?.code !== "23505") return eventError
          ? Response.json({ error: "Journalisation impossible" }, { status: 500 })
          : Response.json({ received: true });
        return Response.json({ received: true });
      },
      GET: async () => new Response("Stripe webhook (POST only)", { status: 200 }),
    },
  },
});
