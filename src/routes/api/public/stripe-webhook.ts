import { createFileRoute } from "@tanstack/react-router";

interface StripeEvent {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
}

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const stripe = await import("@/lib/stripe.server");
        const rawBody = await request.text();
        const signature = request.headers.get("stripe-signature");
        const secret = process.env["STRIPE_WEBHOOK_SECRET"];

        // Aucune écriture avant validation de la signature.
        if (!stripe.verifyStripeSignature(rawBody, signature, secret)) {
          return new Response("Invalid signature", { status: 400 });
        }

        let event: StripeEvent;
        try {
          event = JSON.parse(rawBody) as StripeEvent;
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }
        if (!event.id || !event.type) return new Response("Invalid payload", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Idempotence : un événement déjà traité est ignoré.
        const { error: insertError } = await supabaseAdmin
          .from("stripe_webhook_events")
          .insert({ event_id: event.id, type: event.type });
        if (insertError) {
          if (insertError.code === "23505") return Response.json({ received: true, skipped: true });
          console.error("[stripe-webhook] insert", insertError.code ?? insertError.message);
          return new Response("Storage error", { status: 500 });
        }

        try {
          await handleEvent(stripe, event);
        } catch (error) {
          console.error("[stripe-webhook]", event.type, (error as Error).message);
          // On retire la trace pour permettre un renvoi Stripe.
          await supabaseAdmin.from("stripe_webhook_events").delete().eq("event_id", event.id);
          return new Response("Processing error", { status: 500 });
        }

        return Response.json({ received: true });
      },
    },
  },
});

type StripeModule = typeof import("@/lib/stripe.server");

async function userIdForSubscription(
  stripe: StripeModule,
  subscription: stripeSubscriptionLike,
): Promise<string | null> {
  const fromMetadata = subscription.metadata?.["user_id"];
  if (fromMetadata) return fromMetadata;
  const customerId = stripe.idOf(subscription.customer);
  if (!customerId) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("subscriptions")
    .select("user_id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return data?.user_id ?? null;
}

type stripeSubscriptionLike = import("@/lib/stripe.server").StripeSubscription;

async function handleEvent(stripe: StripeModule, event: StripeEvent): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as unknown as import("@/lib/stripe.server").StripeCheckoutSession;
      const subscriptionId = stripe.idOf(session.subscription ?? null);
      const userId = session.metadata?.["user_id"] ?? null;
      if (!subscriptionId || !userId) return;
      const subscription = await stripe.fetchSubscription(subscriptionId);
      await stripe.persistSubscription(stripe.subscriptionToRow(subscription, userId));
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as unknown as stripeSubscriptionLike;
      const userId = await userIdForSubscription(stripe, subscription);
      if (!userId) return;
      const row = stripe.subscriptionToRow(subscription, userId);
      if (event.type === "customer.subscription.deleted") row.status = "canceled";
      await stripe.persistSubscription(row);
      return;
    }
    case "invoice.payment_succeeded":
    case "invoice.payment_failed": {
      const invoice = event.data.object as { subscription?: string | { id: string } | null };
      const subscriptionId = stripe.idOf(invoice.subscription ?? null);
      if (!subscriptionId) return;
      const subscription = await stripe.fetchSubscription(subscriptionId);
      const userId = await userIdForSubscription(stripe, subscription);
      if (!userId) return;
      await stripe.persistSubscription(stripe.subscriptionToRow(subscription, userId));
      return;
    }
    default:
      return;
  }
}
