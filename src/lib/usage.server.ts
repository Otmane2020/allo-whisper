import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/**
 * Les appels entrants restent toujours disponibles. Essentiel bloque l'émission
 * via AlloClient, Pro inclut 30 min mobiles FR, Volume n'a aucun plafond mensuel
 * de minutes mobiles FR. Les destinations fixes OVH sont hors compteur mobile.
 */
export const PLAN_USAGE_LIMITS = {
  essentiel: 0,
  boutique: 30,
  volume: 0,
} as const;

export const PLAN_RECHARGE_PACKS = {
  boutique: { id: "pack30", minutes: 30, priceCents: 899 },
} as const;

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

export type UsageStatus = "inactive" | "ok" | "warning" | "quota_exceeded";

export interface BusinessUsage {
  active: boolean;
  quotaExempt: boolean;
  unlimitedOutgoing: boolean;
  outboundAllowed: boolean;
  plan: string | null;
  includedMinutes: number;
  rechargeMinutes: number;
  availableMinutes: number;
  usedSeconds: number;
  usedMinutes: number;
  remainingSeconds: number;
  remainingMinutes: number;
  usagePercent: number;
  callCount: number;
  status: UsageStatus;
  blocked: boolean;
  maxCallSeconds: number;
  periodStart: string;
  periodEnd: string;
  rechargeStorageReady: boolean;
  unlimitedIncoming: boolean;
  rechargePack: {
    id: "pack30" | "pack100" | "pack300";
    minutes: number;
    priceCents: number;
  } | null;
}

export function emptyBusinessUsage(now = new Date()): BusinessUsage {
  const bounds = monthBounds(now);
  return {
    active: false,
    quotaExempt: false,
    unlimitedOutgoing: false,
    outboundAllowed: false,
    plan: null,
    includedMinutes: 0,
    rechargeMinutes: 0,
    availableMinutes: 0,
    usedSeconds: 0,
    usedMinutes: 0,
    remainingSeconds: 0,
    remainingMinutes: 0,
    usagePercent: 0,
    callCount: 0,
    status: "inactive",
    blocked: true,
    maxCallSeconds: 0,
    periodStart: bounds.periodStart,
    periodEnd: bounds.periodEnd,
    rechargeStorageReady: false,
    unlimitedIncoming: true,
    rechargePack: null,
  };
}

function monthBounds(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return {
    start,
    end,
    periodStart: start.toISOString().slice(0, 10),
    periodEnd: end.toISOString(),
  };
}

export function currentUsagePeriodStart(now = new Date()): string {
  return monthBounds(now).periodStart;
}

function planLimit(plan: string | null | undefined): number {
  if (!plan || !(plan in PLAN_USAGE_LIMITS)) return 0;
  return PLAN_USAGE_LIMITS[plan as keyof typeof PLAN_USAGE_LIMITS];
}

function rechargePackForPlan(plan: string | null | undefined) {
  if (!plan || !(plan in PLAN_RECHARGE_PACKS)) return null;
  return PLAN_RECHARGE_PACKS[plan as keyof typeof PLAN_RECHARGE_PACKS];
}

function normalizeFrenchNumber(value: string | null | undefined): string {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("0033")) digits = digits.slice(4);
  else if (digits.startsWith("33")) digits = digits.slice(2);
  if (digits.length === 9) digits = "0" + digits;
  return digits;
}

export function isFrenchMobileNumber(value: string | null | undefined): boolean {
  return /^0[67]\d{8}$/.test(normalizeFrenchNumber(value));
}

function isBillableMobileCall(call: {
  direction?: string | null;
  to_number?: string | null;
  duration_seconds?: number | null;
}): boolean {
  const direction = String(call.direction ?? "");
  const billableDirection =
    direction === "outbound" ||
    direction === "outbound_operator" ||
    direction === "outbound_prospecting";
  return billableDirection && isFrenchMobileNumber(call.to_number);
}

export async function loadBusinessUsageWithClient(
  supabase: SupabaseClient<Database>,
  businessId: string,
  now = new Date(),
): Promise<BusinessUsage> {
  const bounds = monthBounds(now);

  const [subscriptionResult, profileResult] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("plan,status")
      .eq("user_id", businessId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("is_superadmin")
      .eq("id", businessId)
      .maybeSingle(),
  ]);

  const { data: subscription, error: subscriptionError } = subscriptionResult;
  if (subscriptionError) {
    console.error("[usage] subscription", subscriptionError.code ?? subscriptionError.message);
  }
  if (profileResult.error) {
    console.error(
      "[usage] owner profile",
      profileResult.error.code ?? profileResult.error.message,
    );
  }

  // Le compte propriétaire/superadmin sert aux tests et à l'exploitation :
  // son absence d'abonnement Stripe ne doit jamais bloquer la téléphonie.
  // Tous les comptes clients restent soumis exactement aux limites de leur forfait.
  const quotaExempt = profileResult.data?.is_superadmin === true;
  const active = quotaExempt || ACTIVE_STATUSES.has(subscription?.status ?? "");
  const plan = subscription?.plan ?? null;
  let customIncluded = 0;
  let customUnlimited = false;
  if (active && plan === "custom_quote") {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: offer, error } = await (supabaseAdmin as any).from("custom_quote_offers")
      .select("included_minutes,unlimited_outgoing").eq("user_id", businessId)
      .eq("module", "standard").eq("status", "paid").order("paid_at", { ascending: false })
      .limit(1).maybeSingle();
    if (error || !offer) throw new Error("custom_quote_usage_unavailable");
    customIncluded = Math.max(0, Number(offer.included_minutes) || 0);
    customUnlimited = offer.unlimited_outgoing === true;
  }
  const includedMinutes = active ? plan === "custom_quote" ? customIncluded : planLimit(plan) : 0;
  const unlimitedOutgoing = active && (quotaExempt || plan === "volume" || customUnlimited);
  const outboundAllowed = active && (quotaExempt || plan === "volume" || plan === "boutique" || (plan === "custom_quote" && (customIncluded > 0 || customUnlimited)));

  const { data: calls, error: callsError } = await supabase
    .from("calls")
    .select("duration_seconds,direction,to_number")
    .eq("business_id", businessId)
    .gte("started_at", bounds.start.toISOString())
    .lt("started_at", bounds.end.toISOString());

  if (callsError) {
    console.error("[usage] calls", callsError.code ?? callsError.message);
    throw new Error("usage_calls_unavailable");
  }

  let rechargeMinutes = 0;
  let rechargeStorageReady = true;
  const rechargeDb = supabase as any;
  const { data: recharges, error: rechargeError } = await rechargeDb
    .from("usage_recharges")
    .select("minutes")
    .eq("user_id", businessId)
    .eq("period_start", bounds.periodStart);

  if (rechargeError) {
    rechargeStorageReady = false;
    console.warn("[usage] recharge storage unavailable", rechargeError.code ?? rechargeError.message);
  } else {
    rechargeMinutes = (recharges ?? []).reduce(
      (total: number, recharge: { minutes?: number | null }) =>
        total + Math.max(0, recharge.minutes ?? 0),
      0,
    );
  }

  const mobileCalls = (calls ?? []).filter(isBillableMobileCall);
  const usedSeconds = mobileCalls.reduce(
    (total, call) => total + Math.max(0, call.duration_seconds ?? 0),
    0,
  );
  const callCount = mobileCalls.filter((call) => (call.duration_seconds ?? 0) > 0).length;

  const availableMinutes = includedMinutes + rechargeMinutes;
  const availableSeconds = availableMinutes * 60;
  const remainingSeconds = Math.max(0, availableSeconds - usedSeconds);
  const usedMinutes = Math.round((usedSeconds / 60) * 10) / 10;
  const remainingMinutes = Math.round((remainingSeconds / 60) * 10) / 10;
  const usagePercent =
    availableSeconds > 0 ? Math.round((usedSeconds / availableSeconds) * 1000) / 10 : 0;

  let status: UsageStatus = unlimitedOutgoing ? "ok" : "inactive";
  if (!unlimitedOutgoing && active && availableSeconds > 0) {
    status =
      usedSeconds >= availableSeconds
        ? "quota_exceeded"
        : usedSeconds >= availableSeconds * 0.8
          ? "warning"
          : "ok";
  }

  // "blocked" applies to mobile calls; "outboundAllowed" also gates fixed
  // outgoing calls on Essentiel. Incoming calls are never affected.
  const blocked = unlimitedOutgoing
    ? false
    : !active || availableSeconds <= 0 || usedSeconds >= availableSeconds;
  const rechargePack = outboundAllowed && !unlimitedOutgoing ? rechargePackForPlan(plan) : null;

  return {
    active,
    quotaExempt,
    unlimitedOutgoing,
    outboundAllowed,
    plan,
    includedMinutes,
    rechargeMinutes,
    availableMinutes,
    usedSeconds,
    usedMinutes,
    remainingSeconds,
    remainingMinutes,
    usagePercent,
    callCount,
    status,
    blocked,
    maxCallSeconds: unlimitedOutgoing
      ? 6 * 60
      : blocked
        ? 0
        : Math.max(1, Math.min(6 * 60, remainingSeconds)),
    periodStart: bounds.periodStart,
    periodEnd: bounds.periodEnd,
    rechargeStorageReady,
    unlimitedIncoming: true,
    rechargePack,
  };
}

export async function loadBusinessUsage(
  businessId: string,
  now = new Date(),
): Promise<BusinessUsage> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return loadBusinessUsageWithClient(supabaseAdmin, businessId, now);
}
