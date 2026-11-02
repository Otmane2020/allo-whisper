import { createFileRoute } from "@tanstack/react-router";

interface StripeEvent {
  id: string;
  type: string;
  data: { object: Record<string, any> };
}

export const Route = createFileRoute("/api/public/prospection-stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const stripe = await import("@/lib/stripe.server");
        const rawBody = await request.text();
        const signature = request.headers.get("stripe-signature");
        const secret = process.env["PROSPECTION_STRIPE_WEBHOOK_SECRET"];
        if (!stripe.verifyStripeSignature(rawBody, signature, secret)) {
          return new Response("Invalid signature", { status: 400 });
        }

        let event: StripeEvent;
        try {
          event = JSON.parse(rawBody) as StripeEvent;
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) &&
          event.data?.object?.metadata?.kind === "custom_quote") {
          const { completeCustomQuoteSession } = await import("@/lib/custom-quote.server");
          await completeCustomQuoteSession(event.data.object as import("@/lib/stripe.server").StripeCheckoutSession);
          return Response.json({ received: true });
        }
        if (event.type.startsWith("customer.subscription.") &&
          event.data?.object?.metadata?.custom_offer_id &&
          event.data?.object?.metadata?.alloclient_module === "prospection") {
          const { syncProspectionCustomSubscription } = await import("@/lib/custom-quote.server");
          await syncProspectionCustomSubscription(event.data.object as import("@/lib/stripe.server").StripeSubscription, event.type);
          return Response.json({ received: true });
        }
        const object = event.data?.object ?? {};
        const metadata = object["metadata"] ?? {};
        if (metadata["alloclient_module"] !== "prospection") {
          return Response.json({ received: true, skipped: true });
        }

        const workspaceId = metadata["workspace_id"] as string | undefined;
        if (!workspaceId) return Response.json({ received: true, skipped: true });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        if (event.type === "checkout.session.completed") {
          const subscriptionId = stripe.idOf(object["subscription"] ?? null);
          const customerId = stripe.idOf(object["customer"] ?? null);
          const plan = metadata["prospection_plan"] ?? "start";
          const minutes = Number(metadata["included_minutes"] ?? 500);
          await supabaseAdmin.from("prospection_subscriptions").upsert({
            workspace_id: workspaceId,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            plan: `prospection_${plan}`,
            status: "active",
            included_minutes: Number.isFinite(minutes) ? minutes : 500,
            updated_at: new Date().toISOString(),
          }, { onConflict: "workspace_id" });
          return Response.json({ received: true });
        }

        if (["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type)) {
          const status = event.type === "customer.subscription.deleted" ? "canceled" : String(object["status"] ?? "active");
          const periodEnd = object["current_period_end"] ? new Date(Number(object["current_period_end"]) * 1000).toISOString() : null;
          await supabaseAdmin.from("prospection_subscriptions").update({
            stripe_subscription_id: object["id"] ?? null,
            status,
            current_period_end: periodEnd,
            updated_at: new Date().toISOString(),
          }).eq("workspace_id", workspaceId);
        }

        return Response.json({ received: true });
      },
    },
  },
});
