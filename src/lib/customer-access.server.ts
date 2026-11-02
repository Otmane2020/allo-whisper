import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Access to operational screens is granted only after an accepted quote,
 * an existing active contract, or an explicit superadmin role.
 * Fail closed when the database cannot be read.
 */
export async function readCustomerAccess(userId: string) {
  const db = supabaseAdmin as any;
  const [profile, subscription, quote, proQuote, proWorkspace, offers] = await Promise.all([
    db.from("profiles").select("is_superadmin").eq("id", userId).maybeSingle(),
    db.from("subscriptions").select("status").eq("user_id", userId).maybeSingle(),
    db.from("onboarding_quote_requests").select("status").eq("business_id", userId).maybeSingle(),
    db.from("prospection_quote_requests").select("status").eq("user_id", userId).maybeSingle(),
    db.from("prospection_workspaces").select("id").eq("owner_id", userId).maybeSingle(),
    db.from("custom_quote_offers").select("module,id").eq("user_id", userId).limit(20),
  ]);
  for (const result of [profile, subscription, quote, proQuote, proWorkspace, offers]) {
    if (result.error) {
      console.error("[access] access verification failed", result.error.code);
      throw new Error("Impossible de vérifier les droits d'accès. Réessayez.");
    }
  }
  const admin = profile.data?.is_superadmin === true;
  const existing = ["active", "trialing", "past_due"].includes(subscription.data?.status ?? "");
  let existingProspection = false;
  if (proWorkspace.data?.id) {
    const res = await db.from("prospection_subscriptions")
      .select("status").eq("workspace_id", proWorkspace.data.id).maybeSingle();
    if (res.error) throw new Error("Impossible de vérifier votre contrat Prospection.");
    existingProspection = ["active", "trialing", "past_due"].includes(res.data?.status ?? "");
  }
  return {
    standardEnabled: admin || existing || (quote.data?.status === "accepted" && !offers.data?.some((o: { module: string }) => o.module === "standard")),
    prospectionEnabled: admin || existingProspection || (proQuote.data?.status === "accepted" && !offers.data?.some((o: { module: string }) => o.module === "prospection")),
    standardStatus: quote.data?.status ?? null,
    prospectionStatus: proQuote.data?.status ?? null,
    hasExistingContract: existing,
    isSuperadmin: admin,
  };
}
