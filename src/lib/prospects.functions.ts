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
const generateInput = z.object({ id: z.string().uuid() });
export const generateProspectPitch = createServerFn({ method: "POST" }).middleware([requireSuperAdmin]).inputValidator((data) => generateInput.parse(data)).handler(async ({ data }) => {
  const { data: prospect, error: readError } = await supabaseAdmin.from("sales_prospects").select("*").eq("id", data.id).single();
  if (readError || !prospect) return { ok: false as const, message: readError?.message || "Prospect introuvable" };
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return { ok: false as const, message: "DEEPSEEK_API_KEY n'est pas configurée." };
  const system = "Tu es commercial B2B pour AlloClient. Réponds uniquement en JSON valide avec les clés phone_pitch, argument_1, argument_2, followup_sms, email_subject, email_body, likely_objection, objection_response. Français, ton humain, sans chiffres ni prix inventés, et ne promets rien qui n'est pas dans la fiche.";
  const prompt = JSON.stringify({ nom: prospect.company_name, ville: prospect.city, zone: prospect.zone, activité: prospect.activity, site: prospect.website, plateforme: prospect.platform, contexte: prospect.context });
  try {
    const response = await fetch("https://api.deepseek.com/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: JSON.stringify({ model: "deepseek-chat", temperature: 0.6, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: prompt }] }), signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`DeepSeek ${response.status}`);
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const generated = JSON.parse(payload.choices?.[0]?.message?.content || "{}");
    const { data: row, error } = await supabaseAdmin.from("sales_prospects").update({ ...generated, updated_at: new Date().toISOString() }).eq("id", data.id).select("*").single();
    if (error) return { ok: false as const, message: error.message };
    return { ok: true as const, prospect: row };
  } catch (error) { return { ok: false as const, message: error instanceof Error ? error.message : "Génération impossible" }; }
});
const importInput = z.object({ csv: z.string().max(1000000) });
export const importProspectsCsv = createServerFn({ method: "POST" }).middleware([requireSuperAdmin]).inputValidator((data) => importInput.parse(data)).handler(async ({ data }) => {
  const lines = data.csv.split(/\r?\n/).filter(Boolean); if (lines.length < 2) return { ok: false as const, message: "CSV vide" };
  const parse = (line: string) => line.match(/(?:^|;)\s*(?:"((?:[^"]|"")*)"|([^;]*))/g)?.map((v) => v.replace(/^;\s*/, "").replace(/^"|"$/g, "").replace(/""/g, '"')) ?? [];
  const headers = parse(lines[0]).map((h) => h.toLowerCase()); const val = (row: string[], ...names: string[]) => row[headers.findIndex((h) => names.includes(h))] || null;
  let imported = 0;
  for (const line of lines.slice(1)) { const row = parse(line); const company = val(row, "nom", "company_name"); if (!company) continue; const { error } = await supabaseAdmin.from("sales_prospects").upsert({ company_name: company, phone: val(row, "telephone", "phone"), city: val(row, "ville", "city"), zone: val(row, "zone"), activity: val(row, "type_commerce", "activity"), maps_url: val(row, "lien_google_maps", "maps_url"), website: val(row, "site_web", "website"), context: val(row, "contexte", "context"), notes: val(row, "notes"), source: "csv", status: "to_review" }, { onConflict: "company_name" }); if (!error) imported++; }
  return { ok: true as const, imported };
});
