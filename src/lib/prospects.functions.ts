import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const prospectInput = z.object({ companyName: z.string().min(2).max(160), contactName: z.string().max(120).optional(), phone: z.string().max(30).optional(), email: z.string().email().optional().or(z.literal("")), website: z.string().url().optional().or(z.literal("")), activity: z.string().max(240).optional(), source: z.string().max(80).default("manual"), notes: z.string().max(2000).optional() });
export const listSalesProspects = createServerFn({ method: "POST" }).middleware([requireSuperAdmin]).handler(async () => {
  const { data, error } = await supabaseAdmin.from("sales_prospects").select("*").order("created_at", { ascending: false }).limit(500);
  return { ok: !error, prospects: data ?? [] };
});
export const createSalesProspect = createServerFn({ method: "POST" }).middleware([requireSuperAdmin]).inputValidator((data) => prospectInput.parse(data)).handler(async ({ data }) => {
  const { data: row, error } = await supabaseAdmin.from("sales_prospects").insert({ company_name: data.companyName, contact_name: data.contactName || null, phone: data.phone || null, email: data.email || null, website: data.website || null, activity: data.activity || null, source: data.source, notes: data.notes || null }).select("*").single();
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const, prospect: row };
});
