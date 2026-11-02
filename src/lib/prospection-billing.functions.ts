import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const planSchema = z.enum(["start", "growth", "scale"]);

const PLANS = {
  start: { name: "AlloClient Prospection Start", amount: 9900, minutes: 500 },
  growth: { name: "AlloClient Prospection Growth", amount: 19900, minutes: 1500 },
  scale: { name: "AlloClient Prospection Scale", amount: 39900, minutes: 4000 },
} as const;

function appOrigin() {
  const configured = process.env["APP_URL"];
  if (configured) return configured.replace(/\/$/, "");
  const request = getRequest();
  return request ? new URL(request.url).origin : "https://alloclient.fr";
}

async function workspaceForUser(supabase: any, userId: string) {
  const { data, error } = await supabase.from("prospection_workspaces").select("id").eq("owner_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Configurez d'abord votre espace Prospection.");
  return data;
}

export const createProspectionCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ plan: planSchema }).parse(input))
  .handler(async ({ data, context }) => {
    // Les nouveaux contrats Prospection nécessitent également un devis accepté.
    if (process.env["ENABLE_LEGACY_NEW_CHECKOUT"] !== "1") {
      return { ok: false as const, url: "", message: "Prospection : demandez un devis personnalisé avant toute mise en service." };
    }
    const stripe = await import("@/lib/stripe.server");
    if (!stripe.isStripeConfigured()) return { ok: false as const, url: "", message: "Stripe n'est pas configuré." };

    try {
      const workspace = await workspaceForUser(context.supabase, context.userId);
      const selected = PLANS[data.plan];
      const { data: existing } = await context.supabase
        .from("prospection_subscriptions")
        .select("stripe_customer_id,status")
        .eq("workspace_id", workspace.id)
        .maybeSingle();

      let customerId = existing?.stripe_customer_id as string | null;
      if (!customerId) {
        const claims = context.claims as { email?: string };
        const customer = await stripe.stripeRequest<{ id: string }>("/customers", {
          method: "POST",
          params: {
            email: claims.email,
            "metadata[user_id]": context.userId,
            "metadata[workspace_id]": workspace.id,
            "metadata[alloclient_module]": "prospection",
          },
        });
        customerId = customer.id;
      }

      await context.supabase.from("prospection_subscriptions").upsert({
        workspace_id: workspace.id,
        stripe_customer_id: customerId,
        plan: `prospection_${data.plan}`,
        status: existing?.status ?? "incomplete",
        included_minutes: selected.minutes,
        updated_at: new Date().toISOString(),
      }, { onConflict: "workspace_id" });

      const origin = appOrigin();
      const session = await stripe.stripeRequest<{ url?: string }>("/checkout/sessions", {
        method: "POST",
        params: {
          mode: "subscription",
          locale: "fr",
          customer: customerId,
          client_reference_id: context.userId,
          success_url: `${origin}/prospection?billing=success&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/prospection?billing=cancelled`,
          allow_promotion_codes: "true",
          // Important pour les codes promo 100 % : si le total tombe à 0 €, Stripe
          // ne demande pas de moyen de paiement. Le checkout se termine directement
          // et le webhook active l'abonnement Prospection.
          payment_method_collection: "if_required",
          "line_items[0][price_data][currency]": "eur",
          "line_items[0][price_data][unit_amount]": selected.amount,
          "line_items[0][price_data][recurring][interval]": "month",
          "line_items[0][price_data][product_data][name]": selected.name,
          "line_items[0][product_data][metadata][alloclient_module]": "prospection",
          "line_items[0][quantity]": "1",
          "metadata[user_id]": context.userId,
          "metadata[workspace_id]": workspace.id,
          "metadata[alloclient_module]": "prospection",
          "metadata[prospection_plan]": data.plan,
          "metadata[included_minutes]": selected.minutes,
          "subscription_data[metadata][user_id]": context.userId,
          "subscription_data[metadata][workspace_id]": workspace.id,
          "subscription_data[metadata][alloclient_module]": "prospection",
          "subscription_data[metadata][prospection_plan]": data.plan,
          "subscription_data[metadata][included_minutes]": selected.minutes,
        },
      });
      if (!session.url) return { ok: false as const, url: "", message: "Stripe n'a pas renvoyé de lien de paiement." };
      return { ok: true as const, url: session.url, message: "" };
    } catch (error) {
      console.error("[prospection-billing]", (error as Error).message);
      return { ok: false as const, url: "", message: "Impossible d'ouvrir le paiement Prospection." };
    }
  });

export const getProspectionBilling = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const workspace = await workspaceForUser(context.supabase, context.userId);
    const { data } = await context.supabase.from("prospection_subscriptions").select("*").eq("workspace_id", workspace.id).maybeSingle();
    return data ?? null;
  });
