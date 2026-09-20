// Accès serveur à l'API Stripe. Ce fichier ne doit jamais être importé côté client.
import { createHmac, timingSafeEqual } from "node:crypto";

const STRIPE_API = "https://api.stripe.com/v1";
const STRIPE_API_VERSION = "2025-08-27.basil";

export class StripeNotConfiguredError extends Error {
  constructor(missing: string) {
    super(`Stripe n'est pas configuré (${missing} manquant).`);
    this.name = "StripeNotConfiguredError";
  }
}

export function stripeSecretKey(): string {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new StripeNotConfiguredError("STRIPE_SECRET_KEY");
  return key;
}

export function isStripeConfigured(): boolean {
  return missingStripeConfiguration().length === 0;
}

const REQUIRED_STRIPE_ENV = [
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRICE_ESSENTIEL_MONTHLY",
  "STRIPE_PRICE_ESSENTIEL_YEARLY",
  "STRIPE_PRICE_BOUTIQUE_MONTHLY",
  "STRIPE_PRICE_BOUTIQUE_YEARLY",
  "STRIPE_PRICE_VOLUME_MONTHLY",
  "STRIPE_PRICE_VOLUME_YEARLY",
] as const;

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
  options: { method?: "GET" | "POST"; params?: StripeParams } = {},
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
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: method === "POST" ? form : null,
    signal: AbortSignal.timeout(15_000),
  });

  const payload = (await response.json()) as { error?: { message?: string; type?: string } };
  if (!response.ok) {
    // Ne jamais renvoyer le détail Stripe au navigateur : on le journalise seulement.
    console.error("[stripe]", method, path, response.status, payload.error?.type ?? "");
    throw new Error("stripe_request_failed");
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

export function subscriptionPriceId(plan: PlanId, billing: BillingInterval): string {
  const name = `STRIPE_PRICE_${plan.toUpperCase()}_${billing.toUpperCase()}`;
  const value = process.env[name];
  if (!value) throw new StripeNotConfiguredError(name);
  return value;
}

export function setupPriceId(plan: PlanId): string | undefined {
  return process.env[`STRIPE_PRICE_SETUP_${plan.toUpperCase()}`] || undefined;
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
    data: Array<{ price?: { id?: string }; current_period_end?: number }>;
  };
}

export interface StripeCheckoutSession {
  id: string;
  mode?: string;
  status?: string;
  payment_status?: string;
  customer?: string | { id: string } | null;
  customer_email?: string | null;
  subscription?: string | { id: string } | null;
  metadata?: Record<string, string>;
  url?: string;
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
