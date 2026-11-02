import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const planSchema = z.enum(["essentiel", "boutique", "volume"]);
const billingSchema = z.enum(["monthly", "yearly"]);
const rechargeSchema = z.enum(["pack30", "pack100", "pack300"]);

const PLAN_RECHARGE_PACK = {
  boutique: "pack30",
} as const;

const GENERIC_ERROR = "Le paiement sécurisé est momentanément indisponible. Réessayez plus tard.";
const NOT_CONFIGURED = "Le paiement sécurisé n'est pas encore activé sur ce compte.";

function appOrigin(): string {
  const configured = process.env["APP_URL"];
  if (configured) return configured.replace(/\/$/, "");
  const request = getRequest();
  return request ? new URL(request.url).origin : "https://alloclient.fr";
}

export interface SubscriptionState {
  configured: boolean;
  active: boolean;
  plan: string | null;
  billingInterval: string | null;
  status: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  autoRechargeEnabled: boolean;
}

const EMPTY_STATE: SubscriptionState = {
  configured: false,
  active: false,
  plan: null,
  billingInterval: null,
  status: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  autoRechargeEnabled: false,
};

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

/* ------------------------------------------------------------------ */
/* Lecture de l'état réel de l'abonnement                              */
/* ------------------------------------------------------------------ */

export const getSubscriptionStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SubscriptionState> => {
    const { isStripeConfigured } = await import("@/lib/stripe.server");
    const { data, error } = await context.supabase
      .from("subscriptions")
      .select(
        "plan,billing_interval,status,current_period_end,cancel_at_period_end,stripe_customer_id,stripe_subscription_id",
      )
      .eq("user_id", context.userId)
      .maybeSingle();

    if (error) {
      console.error("[billing] getSubscriptionStatus", error.code ?? error.message);
      throw new Error(GENERIC_ERROR);
    }

    const configured = isStripeConfigured();
    if (!data) return { ...EMPTY_STATE, configured };

    let autoRechargeEnabled = false;
    if (configured && data.stripe_subscription_id) {
      try {
        const stripe = await import("@/lib/stripe.server");
        const subscription = await stripe.fetchSubscription(data.stripe_subscription_id);
        autoRechargeEnabled = subscription.metadata?.["auto_recharge"] === "true";
      } catch (error) {
        console.warn("[billing] auto recharge status unavailable", (error as Error).message);
      }
    }

    return {
      configured,
      active: ACTIVE_STATUSES.has(data.status ?? ""),
      plan: data.plan,
      billingInterval: data.billing_interval,
      status: data.status,
      currentPeriodEnd: data.current_period_end,
      cancelAtPeriodEnd: Boolean(data.cancel_at_period_end),
      autoRechargeEnabled,
    };
  });

/* ------------------------------------------------------------------ */
/* Consommation mensuelle et plafond                                   */
/* ------------------------------------------------------------------ */

export const getUsageStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { emptyBusinessUsage, loadBusinessUsageWithClient } = await import("@/lib/usage.server");
    try {
      return await loadBusinessUsageWithClient(context.supabase, context.userId);
    } catch (error) {
      // Usage is informative UI state. A missing Lovable Cloud admin secret,
      // a transient database issue, or an unapplied optional migration must
      // never crash the whole authenticated dashboard.
      console.error("[billing] getUsageStatus fallback", (error as Error)?.message ?? error);
      return emptyBusinessUsage();
    }
  });

/* ------------------------------------------------------------------ */
/* Création d'une session Checkout                                     */
/* ------------------------------------------------------------------ */

async function findOrCreateCustomer(userId: string, email: string | undefined): Promise<string> {
  const { stripeRequest } = await import("@/lib/stripe.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data } = await supabaseAdmin
    .from("subscriptions")
    .select("stripe_customer_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (data?.stripe_customer_id) return data.stripe_customer_id;

  const customer = await stripeRequest<{ id: string }>("/customers", {
    method: "POST",
    params: { email, "metadata[user_id]": userId },
  });

  await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_customer_id: customer.id,
      status: "incomplete",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  return customer.id;
}

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        plan: planSchema,
        billing: billingSchema,
        autoRecharge: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    // Nouvelle souscription : proposition personnalisée obligatoire. Aucun checkout direct.
    if (process.env["ENABLE_LEGACY_NEW_CHECKOUT"] !== "1") {
      return { ok: false as const, clientSecret: "", publishableKey: "", message: "La mise en service se fait uniquement sur devis personnalisé validé par notre équipe." };
    }
    const stripe = await import("@/lib/stripe.server");
    if (!stripe.isStripeConfigured()) {
      return {
        ok: false as const,
        clientSecret: "",
        publishableKey: "",
        message: NOT_CONFIGURED,
      };
    }

    try {
      const { data: currentSubscription } = await context.supabase
        .from("subscriptions")
        .select("status")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (ACTIVE_STATUSES.has(currentSubscription?.status ?? "")) {
        return {
          ok: false as const,
          clientSecret: "",
          publishableKey: "",
          message:
            "Vous avez déjà un abonnement AlloClient. Utilisez « Changer de forfait » pour éviter un double abonnement.",
        };
      }

      const [priceId, setupPrice] = await Promise.all([
        stripe.subscriptionPriceId(data.plan, data.billing),
        stripe.setupPriceId(data.plan),
      ]);
      const claims = context.claims as { email?: string };
      const customerId = await findOrCreateCustomer(context.userId, claims.email);
      const origin = appOrigin();

      const params: Record<string, string> = {
        mode: "subscription",
        locale: "fr",
        customer: customerId,
        client_reference_id: context.userId,
        ui_mode: "embedded",
        return_url: `${origin}/onboarding?session_id={CHECKOUT_SESSION_ID}`,
        redirect_on_completion: "if_required",
        allow_promotion_codes: "true",
        payment_method_collection: "if_required",
        billing_address_collection: "auto",
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
        "metadata[user_id]": context.userId,
        "metadata[plan]": data.plan,
        "metadata[billing]": data.billing,
        "metadata[auto_recharge]": data.autoRecharge ? "true" : "false",
        "subscription_data[metadata][user_id]": context.userId,
        "subscription_data[metadata][plan]": data.plan,
        "subscription_data[metadata][billing]": data.billing,
        "subscription_data[metadata][auto_recharge]": data.autoRecharge ? "true" : "false",
      };

      if (setupPrice) {
        params["line_items[1][price]"] = setupPrice;
        params["line_items[1][quantity]"] = "1";
      }

      const session = await stripe.stripeRequest<
        import("@/lib/stripe.server").StripeCheckoutSession
      >("/checkout/sessions", { method: "POST", params });
      const publishableKey = stripe.stripePublishableKey();
      if (!session.client_secret)
        return {
          ok: false as const,
          clientSecret: "",
          publishableKey: "",
          message: GENERIC_ERROR,
        };
      return {
        ok: true as const,
        clientSecret: session.client_secret,
        publishableKey,
        message: "",
      };
    } catch (error) {
      if (error instanceof stripe.StripeNotConfiguredError) {
        console.error("[billing] checkout", error.message);
        return {
          ok: false as const,
          clientSecret: "",
          publishableKey: "",
          message: error.message,
        };
      }
      if (error instanceof stripe.StripeRequestError) {
        console.error("[billing] checkout", error.status, error.stripeType);
        return {
          ok: false as const,
          clientSecret: "",
          publishableKey: "",
          message: error.safeMessage,
        };
      }
      console.error("[billing] checkout", (error as Error).message);
      return {
        ok: false as const,
        clientSecret: "",
        publishableKey: "",
        message: GENERIC_ERROR,
      };
    }
  });

/* ------------------------------------------------------------------ */
/* Recharge automatique mobile                                         */
/* ------------------------------------------------------------------ */

export const updateAutoRecharge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const stripe = await import("@/lib/stripe.server");
    if (!stripe.isStripeConfigured()) {
      return { ok: false as const, enabled: false, message: NOT_CONFIGURED };
    }

    try {
      const { data: row, error } = await context.supabase
        .from("subscriptions")
        .select("stripe_subscription_id,status")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (error || !row?.stripe_subscription_id || !ACTIVE_STATUSES.has(row.status ?? "")) {
        return {
          ok: false as const,
          enabled: false,
          message: "Aucun abonnement actif à modifier.",
        };
      }

      await stripe.stripeRequest(`/subscriptions/${row.stripe_subscription_id}`, {
        method: "POST",
        params: {
          "metadata[auto_recharge]": data.enabled ? "true" : "false",
        },
      });

      return {
        ok: true as const,
        enabled: data.enabled,
        message: data.enabled
          ? "Recharge automatique activée."
          : "Recharge automatique désactivée.",
      };
    } catch (error) {
      console.error("[billing] auto recharge update", (error as Error).message);
      return {
        ok: false as const,
        enabled: false,
        message: GENERIC_ERROR,
      };
    }
  });

/* ------------------------------------------------------------------ */
/* Recharge prépayée d'appels mobiles                                        */
/* ------------------------------------------------------------------ */

export const createUsageRechargeCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ pack: rechargeSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const stripe = await import("@/lib/stripe.server");
    if (!stripe.isStripeConfigured()) {
      return { ok: false as const, url: "", message: NOT_CONFIGURED };
    }

    try {
      const { data: subscription, error } = await context.supabase
        .from("subscriptions")
        .select("plan,status,stripe_customer_id")
        .eq("user_id", context.userId)
        .maybeSingle();

      if (error) {
        console.error("[billing] recharge subscription", error.code ?? error.message);
        return { ok: false as const, url: "", message: GENERIC_ERROR };
      }
      if (!subscription || !ACTIVE_STATUSES.has(subscription.status ?? "")) {
        return {
          ok: false as const,
          url: "",
          message: "Un abonnement actif est nécessaire pour acheter des minutes d'appels mobiles supplémentaires.",
        };
      }

      const plan = subscription.plan as keyof typeof PLAN_RECHARGE_PACK | null;
      const expectedPack = plan ? PLAN_RECHARGE_PACK[plan] : undefined;
      if (!expectedPack || expectedPack !== data.pack) {
        return {
          ok: false as const,
          url: "",
          message: "Cette recharge mobile ne correspond pas à votre forfait actuel.",
        };
      }

      // Vérifie que la migration Supabase des recharges est bien appliquée
      // avant d'accepter un paiement que nous ne pourrions pas créditer.
      const db = context.supabase as any;
      const { error: storageError } = await db
        .from("usage_recharges")
        .select("id")
        .limit(1);
      if (storageError) {
        console.error("[billing] recharge storage", storageError.code ?? storageError.message);
        return {
          ok: false as const,
          url: "",
          message:
            "Le module de recharge n'est pas encore activé. Appliquez la migration Supabase puis réessayez.",
        };
      }

      const [priceId, usage] = await Promise.all([
        stripe.rechargePriceId(data.pack),
        import("@/lib/usage.server"),
      ]);
      const periodStart = usage.currentUsagePeriodStart();
      const claims = context.claims as { email?: string };
      const customerId =
        subscription.stripe_customer_id ??
        (await findOrCreateCustomer(context.userId, claims.email));
      const pack = stripe.rechargePack(data.pack);
      const origin = appOrigin();

      const session = await stripe.stripeRequest<
        import("@/lib/stripe.server").StripeCheckoutSession
      >("/checkout/sessions", {
        method: "POST",
        params: {
          mode: "payment",
          locale: "fr",
          customer: customerId,
          client_reference_id: context.userId,
          success_url: `${origin}/dashboard/abonnement?recharge=success`,
          cancel_url: `${origin}/dashboard/abonnement`,
          "line_items[0][price]": priceId,
          "line_items[0][quantity]": "1",
          "metadata[kind]": "usage_recharge",
          "metadata[user_id]": context.userId,
          "metadata[recharge_pack]": data.pack,
          "metadata[recharge_minutes]": pack.minutes,
          "metadata[usage_period_start]": periodStart,
        },
      });

      if (!session.url) {
        return { ok: false as const, url: "", message: GENERIC_ERROR };
      }
      return { ok: true as const, url: session.url, message: "" };
    } catch (error) {
      if (error instanceof stripe.StripeRequestError) {
        console.error("[billing] recharge", error.status, error.stripeType);
        return { ok: false as const, url: "", message: error.safeMessage };
      }
      console.error("[billing] recharge", (error as Error).message);
      return { ok: false as const, url: "", message: GENERIC_ERROR };
    }
  });

/* ------------------------------------------------------------------ */
/* Vérification serveur d'une session Checkout                         */
/* ------------------------------------------------------------------ */

export const verifyCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        sessionId: z
          .string()
          .min(10)
          .max(200)
          .regex(/^cs_[A-Za-z0-9_]+$/),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const stripe = await import("@/lib/stripe.server");
    if (!stripe.isStripeConfigured()) {
      return { ok: false as const, paid: false, message: NOT_CONFIGURED };
    }
    try {
      const session = await stripe.stripeRequest<
        import("@/lib/stripe.server").StripeCheckoutSession
      >(`/checkout/sessions/${data.sessionId}`);
      if (session.metadata?.["user_id"] !== context.userId) {
        return { ok: false as const, paid: false, message: GENERIC_ERROR };
      }
      const subscriptionId = stripe.idOf(session.subscription ?? null);
      const noPaymentRequired =
        session.payment_status === "no_payment_required" || session.amount_total === 0;
      const paidNow = session.payment_status === "paid";
      const checkoutComplete = session.status === "complete";

      if (!checkoutComplete || (!paidNow && !noPaymentRequired) || !subscriptionId) {
        return {
          ok: true as const,
          paid: false,
          free: false,
          message: "La validation Stripe n'est pas encore terminée.",
        };
      }

      const subscription = await stripe.fetchSubscription(subscriptionId);
      if (!["active", "trialing"].includes(subscription.status)) {
        return {
          ok: true as const,
          paid: false,
          free: noPaymentRequired,
          message: "L'abonnement n'est pas encore actif chez Stripe.",
        };
      }

      await stripe.persistSubscription(stripe.subscriptionToRow(subscription, context.userId));
      return {
        ok: true as const,
        paid: true,
        free: noPaymentRequired,
        message: "",
      };
    } catch (error) {
      console.error("[billing] verifyCheckoutSession", (error as Error).message);
      return { ok: false as const, paid: false, message: GENERIC_ERROR };
    }
  });

/* ------------------------------------------------------------------ */
/* Changement de forfait via Stripe Customer Portal                    */
/* ------------------------------------------------------------------ */

export const createPlanChangePortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ plan: planSchema, billing: billingSchema }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const stripe = await import("@/lib/stripe.server");
    if (!stripe.isStripeConfigured()) {
      return { ok: false as const, url: "", message: NOT_CONFIGURED };
    }

    try {
      const { data: row, error } = await context.supabase
        .from("subscriptions")
        .select("stripe_customer_id,stripe_subscription_id,status,plan,billing_interval")
        .eq("user_id", context.userId)
        .maybeSingle();

      if (error) {
        console.error("[billing] plan change read", error.code ?? error.message);
        return { ok: false as const, url: "", message: GENERIC_ERROR };
      }
      if (
        !row?.stripe_customer_id ||
        !row.stripe_subscription_id ||
        !ACTIVE_STATUSES.has(row.status ?? "")
      ) {
        return {
          ok: false as const,
          url: "",
          message: "Aucun abonnement actif à modifier.",
        };
      }
      if (row.plan === data.plan && row.billing_interval === data.billing) {
        return {
          ok: false as const,
          url: "",
          message: "Ce forfait est déjà actif.",
        };
      }

      const [subscription, priceId] = await Promise.all([
        stripe.fetchSubscription(row.stripe_subscription_id),
        stripe.subscriptionPriceId(data.plan, data.billing),
      ]);
      const itemId = subscription.items?.data?.[0]?.id;
      if (!itemId) {
        return {
          ok: false as const,
          url: "",
          message: "Impossible d'identifier le forfait Stripe actuel.",
        };
      }

      const returnUrl = `${appOrigin()}/dashboard/abonnement`;
      const portal = await stripe.stripeRequest<{ url?: string }>("/billing_portal/sessions", {
        method: "POST",
        params: {
          customer: row.stripe_customer_id,
          return_url: returnUrl,
          "flow_data[type]": "subscription_update_confirm",
          "flow_data[subscription_update_confirm][subscription]": row.stripe_subscription_id,
          "flow_data[subscription_update_confirm][items][0][id]": itemId,
          "flow_data[subscription_update_confirm][items][0][quantity]": "1",
          "flow_data[subscription_update_confirm][items][0][price]": priceId,
          "flow_data[after_completion][type]": "redirect",
          "flow_data[after_completion][redirect][return_url]": returnUrl,
        },
      });
      if (!portal.url) {
        return { ok: false as const, url: "", message: GENERIC_ERROR };
      }
      return { ok: true as const, url: portal.url, message: "" };
    } catch (error) {
      if (error instanceof stripe.StripeRequestError) {
        console.error("[billing] plan change", error.status, error.stripeType);
        return { ok: false as const, url: "", message: error.safeMessage };
      }
      console.error("[billing] plan change", (error as Error).message);
      return { ok: false as const, url: "", message: GENERIC_ERROR };
    }
  });

/* ------------------------------------------------------------------ */
/* Portail client Stripe                                               */
/* ------------------------------------------------------------------ */

export const createCustomerPortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const stripe = await import("@/lib/stripe.server");
    if (!stripe.isStripeConfigured()) {
      return { ok: false as const, url: "", message: NOT_CONFIGURED };
    }
    try {
      const { data } = await context.supabase
        .from("subscriptions")
        .select("stripe_customer_id")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (!data?.stripe_customer_id) {
        return { ok: false as const, url: "", message: "Aucun abonnement à gérer pour le moment." };
      }
      const portal = await stripe.stripeRequest<{ url?: string }>("/billing_portal/sessions", {
        method: "POST",
        params: {
          customer: data.stripe_customer_id,
          return_url: `${appOrigin()}/dashboard/abonnement`,
        },
      });
      if (!portal.url) return { ok: false as const, url: "", message: GENERIC_ERROR };
      return { ok: true as const, url: portal.url, message: "" };
    } catch (error) {
      console.error("[billing] portal", (error as Error).message);
      return { ok: false as const, url: "", message: GENERIC_ERROR };
    }
  });
