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
const updateInput = z.object({ id: z.string().uuid(), status: z.string().max(40).optional(), notes: z.string().max(2000).optional() });
export const updateSalesProspect = createServerFn({ method: "POST" }).middleware([requireSuperAdmin]).inputValidator((data) => updateInput.parse(data)).handler(async ({ data }) => {
  const patch: Record<string, string> = { updated_at: new Date().toISOString() };
  if (data.status !== undefined) patch.status = data.status;
  if (data.notes !== undefined) patch.notes = data.notes;
  const { data: row, error } = await supabaseAdmin.from("sales_prospects").update(patch).eq("id", data.id).select("*").single();
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const, prospect: row };
});
const enrichInput = z.object({ id: z.string().uuid(), website: z.string().url() });
export const enrichSalesProspect = createServerFn({ method: "POST" }).middleware([requireSuperAdmin]).inputValidator((data) => enrichInput.parse(data)).handler(async ({ data }) => {
  try {
    const response = await fetch(data.website, { headers: { "User-Agent": "AlloClient prospect context crawler/1.0" }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const context = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim().slice(0, 12000);
    const { data: row, error } = await supabaseAdmin.from("sales_prospects").update({ website: data.website, context, updated_at: new Date().toISOString() }).eq("id", data.id).select("*").single();
    if (error) return { ok: false as const, message: error.message };
    return { ok: true as const, prospect: row };
  } catch (error) { return { ok: false as const, message: error instanceof Error ? error.message : "Crawl impossible" }; }
});
