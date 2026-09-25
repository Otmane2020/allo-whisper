import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const PLAN_USAGE_LIMITS = {
  essentiel: 30,
  boutique: 180,
  volume: 450,
} as const;

export const PLAN_RECHARGE_PACKS = {
  essentiel: { id: "pack30", minutes: 30, priceCents: 599 },
  boutique: { id: "pack100", minutes: 100, priceCents: 1499 },
  volume: { id: "pack300", minutes: 300, priceCents: 3999 },
} as const;

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

export type UsageStatus = "inactive" | "ok" | "warning" | "quota_exceeded";

export interface BusinessUsage {
  active: boolean;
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

export async function loadBusinessUsageWithClient(
  supabase: SupabaseClient<Database>,
  businessId: string,
  now = new Date(),
): Promise<BusinessUsage> {
  const bounds = monthBounds(now);

  const { data: subscription, error: subscriptionError } = await supabase
    .from("subscriptions")
    .select("plan,status")
    .eq("user_id", businessId)
    .maybeSingle();

  if (subscriptionError) {
    console.error("[usage] subscription", subscriptionError.code ?? subscriptionError.message);
  }

  const active = ACTIVE_STATUSES.has(subscription?.status ?? "");
  const plan = active ? subscription?.plan ?? null : subscription?.plan ?? null;
  const includedMinutes = active ? planLimit(plan) : 0;

  const { data: calls, error: callsError } = await supabase
    .from("calls")
    .select("duration_seconds")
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

  const usedSeconds = (calls ?? []).reduce(
    (total, call) => total + Math.max(0, call.duration_seconds ?? 0),
    0,
  );
  const callCount = (calls ?? []).filter((call) => (call.duration_seconds ?? 0) > 0).length;
  const availableMinutes = includedMinutes + rechargeMinutes;
  const availableSeconds = availableMinutes * 60;
  const remainingSeconds = Math.max(0, availableSeconds - usedSeconds);
  const usedMinutes = Math.round((usedSeconds / 60) * 10) / 10;
  const remainingMinutes = Math.round((remainingSeconds / 60) * 10) / 10;
  const usagePercent =
    availableSeconds > 0 ? Math.round((usedSeconds / availableSeconds) * 1000) / 10 : 0;

  let status: UsageStatus = "inactive";
  if (active && availableSeconds > 0) {
    status =
      usedSeconds >= availableSeconds
        ? "quota_exceeded"
        : usedSeconds >= availableSeconds * 0.8
          ? "warning"
          : "ok";
  }

  // Le compte propriétaire de la plateforme (superadmin) n'est jamais bloqué
  // par le quota : il sert aux tests réels de la ligne et du standard IA.
  const { data: ownerProfile } = await supabase
    .from("profiles")
    .select("is_superadmin")
    .eq("id", businessId)
    .maybeSingle();
  const isOwner = ownerProfile?.is_superadmin === true;
  if (isOwner) {
    return {
      active: true,
      plan: plan ?? "owner",
      includedMinutes: 100000,
      rechargeMinutes,
      availableMinutes: 100000,
      usedSeconds,
      usedMinutes,
      remainingSeconds: 6_000_000,
      remainingMinutes: 100000,
      usagePercent: 0,
      callCount,
      status: "ok",
      blocked: false,
      maxCallSeconds: 360,
      periodStart: bounds.periodStart,
      periodEnd: bounds.periodEnd,
      rechargeStorageReady,
      rechargePack: null,
    };
  }

  const blocked = !active || availableSeconds <= 0 || usedSeconds >= availableSeconds;
  const rechargePack = active ? rechargePackForPlan(plan) : null;

  return {
    active,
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
    maxCallSeconds: blocked ? 0 : Math.max(1, Math.min(360, remainingSeconds)),
    periodStart: bounds.periodStart,
    periodEnd: bounds.periodEnd,
    rechargeStorageReady,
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
