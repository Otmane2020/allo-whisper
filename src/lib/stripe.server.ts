// Accès serveur à l'API Stripe. Ce fichier ne doit jamais être importé côté client.
import { createHmac, timingSafeEqual } from "node:crypto";

const STRIPE_API = "https://api.stripe.com/v1";
const STRIPE_API_VERSION = "2025-08-27.basil";
const INSTALLATION_OFFER_ACTIVE = true;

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
  pack30: { name: "Recharge AlloClient +30 minutes", minutes: 30, amount: 599 },
  pack100: { name: "Recharge AlloClient +100 minutes", minutes: 100, amount: 1499 },
  pack300: { name: "Recharge AlloClient +300 minutes", minutes: 300, amount: 3999 },
};

export const MOBILE_CALL_PACK_IDS = [
  "reception",
  "mobile30",
  "mobile60",
  "mobile120",
  "mobile240",
  "mobile600",
] as const;
export type MobileCallPackId = (typeof MOBILE_CALL_PACK_IDS)[number];

export const MOBILE_CALL_PACKS: Record<
  MobileCallPackId,
  { name: string; minutes: number; amount: number }
> = {
  reception: { name: "Réception seulement", minutes: 0, amount: 0 },
  mobile30: { name: "Pack appels mobiles — 30 minutes", minutes: 30, amount: 499 },
  mobile60: { name: "Pack appels mobiles — 1 heure", minutes: 60, amount: 949 },
  mobile120: { name: "Pack appels mobiles — 2 heures", minutes: 120, amount: 1799 },
  mobile240: { name: "Pack appels mobiles — 4 heures", minutes: 240, amount: 3499 },
  mobile600: { name: "Pack appels mobiles — 10 heures", minutes: 600, amount: 7999 },
};

const CATALOG: Record<
  PlanId,
  {
    name: string;
    monthly: number;
    yearly: number;
    setup: number;
    includedMinutes: number;
  }
> = {
  essentiel: {
    name: "AlloClient Essentiel",
    monthly: 999,
    yearly: 9990,
    setup: 4900,
    includedMinutes: 30,
  },
  boutique: {
    name: "AlloClient Pro",
    monthly: 2999,
    yearly: 29990,
    setup: 9900,
    includedMinutes: 180,
  },
  volume: {
    name: "AlloClient Volume",
    monthly: 5999,
    yearly: 59990,
    setup: 9900,
    includedMinutes: 450,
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
      product.metadata?.["alloclient_catalog_version"] === "v2",
  );
  if (existing) {
    const expectedMinutes = String(CATALOG[plan].includedMinutes);
    if (
      existing.name !== CATALOG[plan].name ||
      existing.metadata?.["alloclient_included_minutes"] !== expectedMinutes
    ) {
      await stripeRequest<StripeProduct>(`/products/${existing.id}`, {
        method: "POST",
        params: {
          name: CATALOG[plan].name,
          "metadata[alloclient_included_minutes]": expectedMinutes,
        },
      });
    }
    return existing.id;
  }

  const product = await stripeRequest<StripeProduct>("/products", {
    method: "POST",
    idempotencyKey: `alloclient-product-${plan}-v2`,
    params: {
      name: CATALOG[plan].name,
      "metadata[alloclient_plan]": plan,
      "metadata[alloclient_kind]": "subscription",
      "metadata[managed_by]": "alloclient",
      "metadata[alloclient_catalog_version]": "v2",
      "metadata[alloclient_included_minutes]": CATALOG[plan].includedMinutes,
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
    idempotencyKey: `alloclient-setup-product-${plan}-v2`,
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
  // Les nouveaux tarifs récurrents utilisent v2 afin de ne jamais réutiliser
  // les anciens Price Stripe. Les abonnements existants restent inchangés.
  const version = "v2";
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
      "metadata[alloclient_included_minutes]": CATALOG[plan].includedMinutes,
    },
  });
  return price.id;
}

export async function subscriptionPriceId(plan: PlanId, billing: BillingInterval): Promise<string> {
  return catalogPrice(plan, billing);
}

export async function setupPriceId(plan: PlanId): Promise<string | null> {
  if (INSTALLATION_OFFER_ACTIVE) return null;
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
      product.metadata?.["alloclient_catalog_version"] === "v1",
  );
  if (existing) return existing.id;

  const product = await stripeRequest<StripeProduct>("/products", {
    method: "POST",
    idempotencyKey: `alloclient-recharge-product-${packId}-v1`,
    params: {
      name: pack.name,
      "metadata[alloclient_kind]": "usage_recharge",
      "metadata[alloclient_recharge_pack]": packId,
      "metadata[alloclient_catalog_version]": "v1",
      "metadata[alloclient_minutes]": pack.minutes,
      "metadata[managed_by]": "alloclient",
    },
  });
  return product.id;
}

export async function rechargePriceId(packId: RechargePackId): Promise<string> {
  const pack = RECHARGE_PACKS[packId];
  const lookupKey = `alloclient_recharge_${packId}_v1`;
  const prices = await stripeRequest<StripeList<{ id: string }>>("/prices", {
    params: { "lookup_keys[]": lookupKey, active: true, limit: 1 },
  });
  if (prices.data[0]) return prices.data[0].id;

  const product = await rechargeProduct(packId);
  const price = await stripeRequest<{ id: string }>("/prices", {
    method: "POST",
    idempotencyKey: `alloclient-recharge-price-${packId}-v1`,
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

async function mobileCallPackProduct(packId: MobileCallPackId): Promise<string> {
  const pack = MOBILE_CALL_PACKS[packId];
  if (pack.amount <= 0) throw new Error("mobile_pack_has_no_price");

  const products = await stripeRequest<StripeList<StripeProduct>>("/products", {
    params: { active: true, limit: 100 },
  });
  const existing = products.data.find(
    (product) =>
      product.metadata?.["alloclient_kind"] === "mobile_call_pack" &&
      product.metadata?.["alloclient_mobile_pack"] === packId &&
      product.metadata?.["alloclient_catalog_version"] === "v1",
  );
  if (existing) return existing.id;

  const product = await stripeRequest<StripeProduct>("/products", {
    method: "POST",
    idempotencyKey: `alloclient-mobile-pack-product-${packId}-v1`,
    params: {
      name: pack.name,
      "metadata[alloclient_kind]": "mobile_call_pack",
      "metadata[alloclient_mobile_pack]": packId,
      "metadata[alloclient_catalog_version]": "v1",
      "metadata[alloclient_minutes]": pack.minutes,
      "metadata[managed_by]": "alloclient",
    },
  });
  return product.id;
}

export async function mobileCallPackPriceId(packId: MobileCallPackId): Promise<string | null> {
  const pack = MOBILE_CALL_PACKS[packId];
  if (pack.amount <= 0) return null;

  const lookupKey = `alloclient_mobile_${packId}_v1`;
  const prices = await stripeRequest<StripeList<{ id: string }>>("/prices", {
    params: { "lookup_keys[]": lookupKey, active: true, limit: 1 },
  });
  if (prices.data[0]) return prices.data[0].id;

  const product = await mobileCallPackProduct(packId);
  const price = await stripeRequest<{ id: string }>("/prices", {
    method: "POST",
    idempotencyKey: `alloclient-mobile-pack-price-${packId}-v1`,
    params: {
      product,
      currency: "eur",
      unit_amount: pack.amount,
      lookup_key: lookupKey,
      "metadata[alloclient_kind]": "mobile_call_pack",
      "metadata[alloclient_mobile_pack]": packId,
      "metadata[alloclient_minutes]": pack.minutes,
    },
  });
  return price.id;
}

export function mobileCallPack(packId: MobileCallPackId) {
  return MOBILE_CALL_PACKS[packId];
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
  cancel_at_period_end?: boolean;
  current_period_end?: number;
  metadata?: Record<string, string>;
  items?: {
    data: Array<{ id?: string; price?: { id?: string }; current_period_end?: number }>;
  };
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
