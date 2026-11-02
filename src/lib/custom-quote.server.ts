import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchSubscription, idOf, persistSubscription, subscriptionToRow, type StripeCheckoutSession } from "@/lib/stripe.server";

type OfferRow = {
  id: string; user_id: string; module: "standard" | "prospection";
  status: string; billing_mode: "month" | "year" | "one_time";
  amount_cents: number; setup_fee_cents: number; included_minutes: number;
  stripe_checkout_session_id: string; stripe_subscription_id: string | null;
};

/**
 * Called only after verifying Stripe's webhook signature.
 * A Checkout return URL by itself never grants access.
 */
export async function completeCustomQuoteSession(session: StripeCheckoutSession): Promise<boolean> {
  if (session.metadata?.["kind"] !== "custom_quote") return false;
  if (session.payment_status !== "paid") return true;

  const offerId = session.metadata?.["offer_id"];
  const userId = session.metadata?.["user_id"];
  const module = session.metadata?.["alloclient_module"];
  if (!offerId || !userId || !["standard", "prospection"].includes(module ?? "")) {
    throw new Error("custom_quote_metadata_invalid");
  }

  const db = supabaseAdmin as any;
  const { data, error } = await db.from("custom_quote_offers").select("*")
    .eq("id", offerId).eq("user_id", userId).eq("module", module).maybeSingle();
  if (error || !data) throw new Error("custom_quote_offer_missing");
  const offer = data as OfferRow;
  if (offer.stripe_checkout_session_id !== session.id) throw new Error("custom_quote_session_mismatch");
  if (offer.status === "paid") return true;
  if (offer.status !== "sent") throw new Error("custom_quote_not_payable");
  if (session.amount_total !== offer.amount_cents + offer.setup_fee_cents) {
    throw new Error("custom_quote_amount_mismatch");
  }

  const customerId = idOf(session.customer ?? null);
  if (!customerId) throw new Error("custom_quote_customer_missing");

  const subscriptionId = idOf(session.subscription ?? null);
  const recurring = offer.billing_mode !== "one_time";
  if (recurring && !subscriptionId) throw new Error("custom_quote_subscription_missing");
  let subscription = null;
  if (recurring && subscriptionId) {
    subscription = await fetchSubscription(subscriptionId);
    if (!["active", "trialing"].includes(subscription.status)) {
      throw new Error("custom_quote_subscription_not_active");
    }
  }

  if (offer.module === "standard") {
    if (subscription) {
      const row = subscriptionToRow(subscription, userId);
      row.plan = "custom_quote";
      row.billing_interval = offer.billing_mode === "month" ? "monthly" : "yearly";
      await persistSubscription(row);
    } else {
      const { error: saveError } = await db.from("subscriptions").upsert({
        user_id: userId, stripe_customer_id: customerId,
        stripe_subscription_id: null, stripe_price_id: null, plan: "custom_quote",
        billing_interval: "one_time", status: "active",
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (saveError) throw new Error("custom_quote_subscription_storage_failed");
    }
  } else {
    const { data: workspace, error: workspaceError } = await db.from("prospection_workspaces")
      .select("id").eq("owner_id", userId).maybeSingle();
    if (workspaceError || !workspace) throw new Error("custom_quote_workspace_missing");
    const { error: saveError } = await db.from("prospection_subscriptions").upsert({
      workspace_id: workspace.id, stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId || null,
      plan: "prospection_custom_quote",
      included_minutes: offer.included_minutes,
      status: subscription?.status ?? "active",
      updated_at: new Date().toISOString(),
    }, { onConflict: "workspace_id" });
    if (saveError) throw new Error("custom_quote_prospection_subscription_storage_failed");
  }

  const now = new Date().toISOString();
  const { error: offerError } = await db.from("custom_quote_offers").update({
    status: "paid", paid_at: now, stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId || null, updated_at: now,
  }).eq("id", offer.id).eq("status", "sent");
  if (offerError) throw new Error("custom_quote_paid_storage_failed");
  const table = offer.module === "standard" ? "onboarding_quote_requests" : "prospection_quote_requests";
  const userColumn = offer.module === "standard" ? "business_id" : "user_id";
  const { error: quoteError } = await db.from(table).update({
    status: "accepted", updated_at: now,
  }).eq(userColumn, userId);
  if (quoteError) throw new Error("custom_quote_activation_failed");
  return true;
}


/** Keep the Prospection entitlement consistent when Stripe renews or cancels a custom subscription. */
export async function syncProspectionCustomSubscription(
  subscription: import("@/lib/stripe.server").StripeSubscription,
  eventType: string,
): Promise<void> {
  const offerId = subscription.metadata?.["custom_offer_id"];
  const userId = subscription.metadata?.["user_id"];
  if (!offerId || !userId || subscription.metadata?.["alloclient_module"] !== "prospection") return;
  const db = supabaseAdmin as any;
  const { data: offer, error } = await db.from("custom_quote_offers").select("id,user_id,module,status")
    .eq("id", offerId).eq("user_id", userId).eq("module", "prospection").maybeSingle();
  if (error || !offer) throw new Error("custom_prospection_subscription_missing_offer");
  const { data: workspace, error: workspaceError } = await db.from("prospection_workspaces")
    .select("id").eq("owner_id", userId).maybeSingle();
  if (workspaceError || !workspace) throw new Error("custom_prospection_workspace_missing");
  const status = eventType === "customer.subscription.deleted" ? "canceled" : subscription.status;
  const { error: updateError } = await db.from("prospection_subscriptions").update({
    status, stripe_subscription_id: subscription.id,
    current_period_end: subscription.current_period_end
      ? new Date(subscription.current_period_end * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq("workspace_id", workspace.id).eq("stripe_subscription_id", subscription.id);
  if (updateError) throw new Error("custom_prospection_subscription_sync_failed");
}
