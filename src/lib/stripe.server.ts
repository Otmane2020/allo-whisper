// Accès serveur à l'API Stripe. Ce fichier ne doit jamais être importé côté client.
import { createHmac, timingSafeEqual } from "node:crypto";

const STRIPE_API = "https://api.stripe.com/v1";
const STRIPE_API_VERSION = "2025-08-27.basil";
// Frais uniques de 99 € avant remise : Essentiel -20 %, Pro -50 %, Volume offerts.

export class StripeNotConfiguredError extends Error {
  constructor(missing: string) {
    super(`Configuration Stripe incorrecte : ${missing}.`);
    this.name = "StripeNotConfiguredError";
  }
}

export class StripeRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly stripeType: string,
    public readonly safeMessage: string,
  ) {
    super(`Stripe API ${status}: ${stripeType}`);
    this.name = "StripeRequestError";
  }
}

export function stripeSecretKey(): string {
  const key = process.env["STRIPE_SECRET_KEY"]?.trim();
  if (!key) throw new StripeNotConfiguredError("STRIPE_SECRET_KEY");
  if (!/^sk_(test|live)_/.test(key))
    throw new StripeNotConfiguredError("STRIPE_SECRET_KEY invalide");
  return key;
}

export function stripePublishableKey(): string {
  const key = process.env["STRIPE_PUBLISHABLE_KEY"]?.trim();
  if (!key) throw new StripeNotConfiguredError("STRIPE_PUBLISHABLE_KEY");
  if (!/^pk_(test|live)_/.test(key))
    throw new StripeNotConfiguredError("STRIPE_PUBLISHABLE_KEY invalide");
  const secretLive = stripeSecretKey().startsWith("sk_live_");
  if (secretLive !== key.startsWith("pk_live_"))
    throw new StripeNotConfiguredError("clés Stripe test/live incompatibles");
  return key;
}

export function isStripeConfigured(): boolean {
  return missingStripeConfiguration().length === 0;
}

// Checkout peut fonctionner dès que la clé serveur Stripe est disponible.
// Le secret webhook est contrôlé séparément : il est nécessaire au suivi des
// renouvellements, mais ne doit pas bloquer le premier paiement vérifié au retour.
const REQUIRED_STRIPE_ENV = ["STRIPE_SECRET_KEY"] as const;

/** Vérifie la configuration sans jamais exposer la valeur des secrets. */
export function missingStripeConfiguration(): string[] {
  return REQUIRED_STRIPE_ENV.filter((name) => !process.env[name]);
}

type StripeParams = Record<string, string | number | boolean | undefined>;

function toForm(params: StripeParams): URLSearchParams {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    form.set(key, String(value));
  }
  return form;
}

export async function stripeRequest<T>(
  path: string,
  options: { method?: "GET" | "POST"; params?: StripeParams; idempotencyKey?: string } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const form = toForm(options.params ?? {});
  const url =
    method === "GET" && form.size ? `${STRIPE_API}${path}?${form}` : `${STRIPE_API}${path}`;

  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${stripeSecretKey()}`,
      "Stripe-Version": STRIPE_API_VERSION,
      ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: method === "POST" ? form : null,
    signal: AbortSignal.timeout(15_000),
  });

  const payload = (await response.json()) as {
    error?: { message?: string; type?: string; code?: string };
  };
  if (!response.ok) {
    // Ne jamais renvoyer le détail Stripe au navigateur : on le journalise seulement.
    console.error("[stripe]", method, path, response.status, payload.error?.type ?? "");
    const safeMessage =
      response.status === 401
        ? "La clé secrète Stripe est refusée. Vérifiez qu'elle est complète et active."
        : response.status === 403
          ? "La clé Stripe n'autorise pas la gestion des produits et abonnements."
          : payload.error?.message || "Stripe a refusé la création du paiement.";
    throw new StripeRequestError(
      response.status,
      payload.error?.code || payload.error?.type || "stripe_error",
      safeMessage,
    );
  }
  return payload as T;
}

/* ------------------------------------------------------------------ */
/* Vérification de signature webhook                                   */
/* ------------------------------------------------------------------ */

export function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined,
  toleranceSeconds = 300,
): boolean {
  if (!signatureHeader || !secret) return false;

  let timestamp = "";
  const signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const [key, value] = part.trim().split("=");
    if (key === "t" && value) timestamp = value;
    if (key === "v1" && value) signatures.push(value);
  }
  if (!timestamp || signatures.length === 0) return false;

  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > toleranceSeconds) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");

  return signatures.some((candidate) => {
    const candidateBuf = Buffer.from(candidate, "utf8");
    if (candidateBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(candidateBuf, expectedBuf);
  });
}

/* ------------------------------------------------------------------ */
/* Catalogue : plan + cycle → Price Stripe (toujours côté serveur)     */
/* ------------------------------------------------------------------ */

export const PLAN_IDS = ["essentiel", "boutique", "volume"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type BillingInterval = "monthly" | "yearly";

export const RECHARGE_PACK_IDS = ["pack30", "pack100", "pack300"] as const;
export type RechargePackId = (typeof RECHARGE_PACK_IDS)[number];

export const RECHARGE_PACKS: Record<
  RechargePackId,
  { name: string; minutes: number; amount: number }
> = {
  pack30: {
    name: "Recharge appels mobiles +30 minutes",
    minutes: 30,
    amount: 899,
  },
  pack100: {
    name: "Recharge appels mobiles +100 minutes",
    minutes: 100,
    amount: 2499,
  },
  pack300: {
    name: "Recharge appels mobiles +300 minutes",
    minutes: 300,
    amount: 6499,
  },
};

const CATALOG: Record<
  PlanId,
  {
    name: string;
    monthly: number;
    yearly: number;
    setup: number;
    includedMobileMinutes: number;
  }
> = {
  essentiel: {
    name: "AlloClient Essentiel",
    monthly: 1999,
    yearly: 19990,
    setup: 7920,
    includedMobileMinutes: 0,
  },
  boutique: {
    name: "AlloClient Pro",
    monthly: 3999,
    yearly: 39990,
    setup: 4950,
    includedMobileMinutes: 30,
  },
  volume: {
    name: "AlloClient Volume",
    monthly: 6999,
    yearly: 69990,
    setup: 0,
    includedMobileMinutes: -1,
  },
};

interface StripeList<T> {
  data: T[];
}

interface StripeProduct {
  id: string;
  name?: string;
  metadata?: Record<string, string>;
}

async function catalogProduct(plan: PlanId): Promise<string> {
  const products = await stripeRequest<StripeList<StripeProduct>>("/products", {
    params: { active: true, limit: 100 },
  });
  const existing = products.data.find(
    (product) =>
      product.metadata?.["alloclient_plan"] === plan &&
      product.metadata?.["alloclient_kind"] !== "setup" &&
      product.metadata?.["alloclient_catalog_version"] === "v3",
  );
  if (existing) {
    const expectedMinutes = String(CATALOG[plan].includedMobileMinutes);
    if (
      existing.name !== CATALOG[plan].name ||
      existing.metadata?.["alloclient_included_mobile_minutes"] !== expectedMinutes
    ) {
      await stripeRequest<StripeProduct>(`/products/${existing.id}`, {
        method: "POST",
        params: {
          name: CATALOG[plan].name,
          "metadata[alloclient_included_mobile_minutes]": expectedMinutes,
        },
      });
    }
    return existing.id;
  }

  const product = await stripeRequest<StripeProduct>("/products", {
    method: "POST",
    idempotencyKey: `alloclient-product-${plan}-v3`,
    params: {
      name: CATALOG[plan].name,
      "metadata[alloclient_plan]": plan,
      "metadata[alloclient_kind]": "subscription",
      "metadata[managed_by]": "alloclient",
      "metadata[alloclient_catalog_version]": "v3",
      "metadata[alloclient_included_mobile_minutes]": CATALOG[plan].includedMobileMinutes,
    },
  });
  return product.id;
}

async function catalogSetupProduct(plan: PlanId): Promise<string> {
  const products = await stripeRequest<StripeList<StripeProduct>>("/products", {
    params: { active: true, limit: 100 },
  });
  const existing = products.data.find(
    (product) =>
      product.metadata?.["alloclient_plan"] === plan &&
      product.metadata?.["alloclient_kind"] === "setup",
  );
  if (existing) return existing.id;

  const product = await stripeRequest<StripeProduct>("/products", {
    method: "POST",
    idempotencyKey: `alloclient-setup-product-${plan}-v3`,
    params: {
      name: `Frais d'installation — ${CATALOG[plan].name}`,
      "metadata[alloclient_plan]": plan,
      "metadata[alloclient_kind]": "setup",
      "metadata[managed_by]": "alloclient",
    },
  });
  return product.id;
}

async function catalogPrice(plan: PlanId, kind: BillingInterval | "setup"): Promise<string> {
  // Les prix récurrents v3 sont inchangés. Les frais d’installation v4 ont
  // de nouveaux montants : ne jamais réutiliser les anciens Price Stripe.
  const version = kind === "setup" ? "v4" : "v3";
  const lookupKey = `alloclient_${plan}_${kind}_${version}`;
  const prices = await stripeRequest<StripeList<{ id: string }>>("/prices", {
    params: { "lookup_keys[]": lookupKey, active: true, limit: 1 },
  });
  if (prices.data[0]) return prices.data[0].id;

  const recurring = kind !== "setup";
  const product = recurring ? await catalogProduct(plan) : await catalogSetupProduct(plan);
  const price = await stripeRequest<{ id: string }>("/prices", {
    method: "POST",
    idempotencyKey: `alloclient-price-${plan}-${kind}-${version}`,
    params: {
      product,
      currency: "eur",
      unit_amount: CATALOG[plan][kind],
      lookup_key: lookupKey,
      ...(recurring ? { "recurring[interval]": kind === "monthly" ? "month" : "year" } : {}),
      "metadata[alloclient_plan]": plan,
      "metadata[alloclient_kind]": kind,
      "metadata[alloclient_included_mobile_minutes]": CATALOG[plan].includedMobileMinutes,
    },
  });
  return price.id;
}

export async function subscriptionPriceId(plan: PlanId, billing: BillingInterval): Promise<string> {
  return catalogPrice(plan, billing);
}

export async function setupPriceId(plan: PlanId): Promise<string | null> {
  if (CATALOG[plan].setup === 0) return null;
  return catalogPrice(plan, "setup");
}

async function rechargeProduct(packId: RechargePackId): Promise<string> {
  const pack = RECHARGE_PACKS[packId];
  const products = await stripeRequest<StripeList<StripeProduct>>("/products", {
    params: { active: true, limit: 100 },
  });
  const existing = products.data.find(
    (product) =>
      product.metadata?.["alloclient_kind"] === "usage_recharge" &&
      product.metadata?.["alloclient_recharge_pack"] === packId &&
      product.metadata?.["alloclient_catalog_version"] === "v2",
  );
  if (existing) return existing.id;

  const product = await stripeRequest<StripeProduct>("/products", {
    method: "POST",
    idempotencyKey: `alloclient-recharge-product-${packId}-v2`,
    params: {
      name: pack.name,
      "metadata[alloclient_kind]": "usage_recharge",
      "metadata[alloclient_recharge_pack]": packId,
      "metadata[alloclient_catalog_version]": "v2",
      "metadata[alloclient_minutes]": pack.minutes,
      "metadata[managed_by]": "alloclient",
    },
  });
  return product.id;
}

export async function rechargePriceId(packId: RechargePackId): Promise<string> {
  const pack = RECHARGE_PACKS[packId];
  const lookupKey = `alloclient_recharge_${packId}_v2`;
  const prices = await stripeRequest<StripeList<{ id: string }>>("/prices", {
    params: { "lookup_keys[]": lookupKey, active: true, limit: 1 },
  });
  if (prices.data[0]) return prices.data[0].id;

  const product = await rechargeProduct(packId);
  const price = await stripeRequest<{ id: string }>("/prices", {
    method: "POST",
    idempotencyKey: `alloclient-recharge-price-${packId}-v2`,
    params: {
      product,
      currency: "eur",
      unit_amount: pack.amount,
      lookup_key: lookupKey,
      "metadata[alloclient_kind]": "usage_recharge",
      "metadata[alloclient_recharge_pack]": packId,
      "metadata[alloclient_minutes]": pack.minutes,
    },
  });
  return price.id;
}

export function rechargePack(packId: RechargePackId) {
  return RECHARGE_PACKS[packId];
}

const PLAN_AUTO_RECHARGE_PACK: Record<PlanId, RechargePackId | null> = {
  essentiel: null,
  boutique: "pack30",
  volume: null,
};

const AUTO_RECHARGE_THRESHOLD_MINUTES: Record<PlanId, number> = {
  essentiel: 0,
  boutique: 3,
  volume: 0,
};

export async function maybeAutoRechargeMobileMinutes(userId: string): Promise<{
  charged: boolean;
  reason: string;
  minutes?: number;
  amount?: number;
}> {
  const { loadBusinessUsage } = await import("@/lib/usage.server");
  const usage = await loadBusinessUsage(userId);
  if (!usage.active || !usage.rechargePack || !usage.plan || !(usage.plan in PLAN_AUTO_RECHARGE_PACK)) {
    return { charged: false, reason: "inactive" };
  }

  const plan = usage.plan as PlanId;
  if (usage.remainingMinutes > AUTO_RECHARGE_THRESHOLD_MINUTES[plan]) {
    return { charged: false, reason: "enough_credit" };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const { data: row, error: subscriptionError } = await db
    .from("subscriptions")
    .select("stripe_customer_id,stripe_subscription_id,status")
    .eq("user_id", userId)
    .maybeSingle();
  if (subscriptionError || !row?.stripe_customer_id || !row?.stripe_subscription_id) {
    return { charged: false, reason: "subscription_unavailable" };
  }

  const subscription = await fetchSubscription(row.stripe_subscription_id);
  if (subscription.metadata?.["auto_recharge"] !== "true") {
    return { charged: false, reason: "disabled" };
  }

  const packId = PLAN_AUTO_RECHARGE_PACK[plan];
  if (!packId) return { charged: false, reason: "no_recharge_for_plan" };
  const pack = RECHARGE_PACKS[packId];

  const { data: existingRecharges, error: rechargeReadError } = await db
    .from("usage_recharges")
    .select("id")
    .eq("user_id", userId)
    .eq("period_start", usage.periodStart);
  if (rechargeReadError) {
    console.warn("[stripe] auto recharge storage unavailable", rechargeReadError.message);
    return { charged: false, reason: "storage_unavailable" };
  }

  const customerId = row.stripe_customer_id as string;
  let paymentMethodId = idOf(subscription.default_payment_method ?? null);
  if (!paymentMethodId) {
    const customer = await stripeRequest<StripeCustomer>(`/customers/${customerId}`);
    paymentMethodId = idOf(customer.invoice_settings?.default_payment_method ?? null);
  }
  if (!paymentMethodId) {
    return { charged: false, reason: "payment_method_missing" };
  }

  const sequence = (existingRecharges ?? []).length;
  const intent = await stripeRequest<StripePaymentIntent>("/payment_intents", {
    method: "POST",
    idempotencyKey: `alloclient-auto-mobile-${userId}-${usage.periodStart}-${sequence}`,
    params: {
      amount: pack.amount,
      currency: "eur",
      customer: customerId,
      payment_method: paymentMethodId,
      off_session: true,
      confirm: true,
      description: pack.name,
      "metadata[kind]": "usage_recharge",
      "metadata[user_id]": userId,
      "metadata[recharge_pack]": packId,
      "metadata[recharge_minutes]": pack.minutes,
      "metadata[usage_period_start]": usage.periodStart,
      "metadata[automatic]": "true",
    },
  });

  if (intent.status !== "succeeded") {
    return { charged: false, reason: intent.status || "payment_pending" };
  }

  const { error: insertError } = await db.from("usage_recharges").upsert(
    {
      user_id: userId,
      stripe_session_id: intent.id,
      pack_id: packId,
      minutes: pack.minutes,
      amount_cents: pack.amount,
      period_start: usage.periodStart,
    },
    { onConflict: "stripe_session_id" },
  );
  if (insertError) {
    console.error("[stripe] auto recharge persist", insertError.message);
    throw new Error("auto_recharge_persist_failed");
  }

  return {
    charged: true,
    reason: "charged",
    minutes: pack.minutes,
    amount: pack.amount,
  };
}

/** Retrouve le plan et le cycle à partir d'un price id Stripe. */
export function planFromPriceId(priceId: string | null | undefined): {
  plan: PlanId | null;
  billing: BillingInterval | null;
} {
  if (!priceId) return { plan: null, billing: null };
  for (const plan of PLAN_IDS) {
    for (const billing of ["monthly", "yearly"] as const) {
      if (process.env[`STRIPE_PRICE_${plan.toUpperCase()}_${billing.toUpperCase()}`] === priceId) {
        return { plan, billing };
      }
    }
  }
  return { plan: null, billing: null };
}

/* ------------------------------------------------------------------ */
/* Types Stripe minimaux utilisés                                      */
/* ------------------------------------------------------------------ */

export interface StripeSubscription {
  id: string;
  customer: string | { id: string };
  status: string;
  default_payment_method?: string | { id: string } | null;
  cancel_at_period_end?: boolean;
  current_period_end?: number;
  metadata?: Record<string, string>;
  items?: {
    data: Array<{ id?: string; price?: { id?: string }; current_period_end?: number }>;
  };
}

export interface StripeCustomer {
  id: string;
  invoice_settings?: {
    default_payment_method?: string | { id: string } | null;
  };
}

export interface StripePaymentIntent {
  id: string;
  status: string;
  amount?: number;
}

export interface StripeCheckoutSession {
  id: string;
  mode?: string;
  status?: string;
  payment_status?: string;
  amount_total?: number | null;
  customer?: string | { id: string } | null;
  customer_email?: string | null;
  subscription?: string | { id: string } | null;
  metadata?: Record<string, string>;
  url?: string;
  client_secret?: string;
}

export function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

export interface SubscriptionRowInput {
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  stripe_price_id: string | null;
  plan: string | null;
  billing_interval: string | null;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

export function subscriptionToRow(
  subscription: StripeSubscription,
  userId: string,
): SubscriptionRowInput {
  const item = subscription.items?.data?.[0];
  const priceId = item?.price?.id ?? null;
  const mapped = planFromPriceId(priceId);
  const periodEnd = subscription.current_period_end ?? item?.current_period_end ?? null;
  return {
    user_id: userId,
    stripe_customer_id: idOf(subscription.customer) ?? "",
    stripe_subscription_id: subscription.id,
    stripe_price_id: priceId,
    plan: subscription.metadata?.["plan"] ?? mapped.plan,
    billing_interval: subscription.metadata?.["billing"] ?? mapped.billing,
    status: subscription.status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
  };
}

/** Écrit (ou met à jour) l'abonnement en base avec le service role. */
export async function persistSubscription(row: SubscriptionRowInput): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("subscriptions")
    .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    console.error("[stripe] persistSubscription", error.code ?? error.message);
    throw new Error("subscription_persist_failed");
  }
}

export async function fetchSubscription(subscriptionId: string): Promise<StripeSubscription> {
  return stripeRequest<StripeSubscription>(`/subscriptions/${subscriptionId}`);
}
