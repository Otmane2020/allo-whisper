import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const CATALOG = {
  essentiel: { name: "Essentiel", monthly: 79, yearly: 790, setup: 49 },
  boutique: { name: "Boutique", monthly: 149, yearly: 1490, setup: 99 },
  volume: { name: "Volume", monthly: 149, yearly: 1490, setup: 99 },
} as const;

export const getBillingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("subscriptions")
      .select("plan,status,current_period_end,cancel_at_period_end")
      .eq("user_id", context.userId)
      .maybeSingle();
    return data ?? null;
  });

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      plan: z.enum(["essentiel", "boutique", "volume"]),
      billing: z.enum(["monthly", "yearly"]),
      areaCode: z.enum(["01", "02", "03", "04", "05", "09"]).default("01"),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const secret = process.env["STRIPE_SECRET_KEY"];
    if (!secret) return { ok: false as const, url: "", message: "Le paiement sécurisé sera disponible dès que Stripe sera connecté." };

    const request = getRequest();
    const origin = process.env["APP_URL"] || (request ? new URL(request.url).origin : "https://alloclient.com");
    const plan = CATALOG[data.plan];
    const amount = data.billing === "yearly" ? plan.yearly : plan.monthly;
    const interval = data.billing === "yearly" ? "year" : "month";
    const claims = context.claims as { email?: string };
    const params = new URLSearchParams({
      mode: "subscription",
      locale: "fr",
      success_url: `${origin}/dashboard/abonnement?paiement=traitement`,
      cancel_url: `${origin}/dashboard/abonnement?paiement=annule`,
      allow_promotion_codes: "true",
      billing_address_collection: "auto",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "eur",
      "line_items[0][price_data][unit_amount]": String(amount * 100),
      "line_items[0][price_data][recurring][interval]": interval,
      "line_items[0][price_data][product_data][name]": `AlloClient — forfait ${plan.name}`,
      "line_items[1][quantity]": "1",
      "line_items[1][price_data][currency]": "eur",
      "line_items[1][price_data][unit_amount]": String(plan.setup * 100),
      "line_items[1][price_data][product_data][name]": "Installation et attribution du numéro français",
      "metadata[user_id]": context.userId,
      "metadata[plan]": data.plan,
      "metadata[area_code]": data.areaCode,
      "subscription_data[metadata][user_id]": context.userId,
      "subscription_data[metadata][plan]": data.plan,
      "subscription_data[metadata][area_code]": data.areaCode,
    });
    if (claims.email) params.set("customer_email", claims.email);

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
      signal: AbortSignal.timeout(15_000),
    });
    const payload = (await response.json()) as { url?: string; error?: { message?: string } };
    if (!response.ok || !payload.url) {
      console.error("[billing] Stripe checkout", payload.error?.message || response.status);
      return { ok: false as const, url: "", message: "Impossible d'ouvrir le paiement sécurisé." };
    }
    return { ok: true as const, url: payload.url, message: "" };
  });
