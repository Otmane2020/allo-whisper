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

const callInput = z.object({ id: z.string().uuid() });
export const callSalesProspect = createServerFn({ method: "POST" }).middleware([requireSuperAdmin]).inputValidator((data) => callInput.parse(data)).handler(async ({ data }) => {
  const gatewayUrl = process.env.VOICE_GATEWAY_URL?.replace(/\/+$/, "");
  const secret = process.env.VOICE_GATEWAY_SECRET;
  if (!gatewayUrl || !secret) return { ok: false as const, message: "Passerelle téléphonique non configurée." };
  const { data: prospect, error: prospectError } = await supabaseAdmin.from("sales_prospects").select("*").eq("id", data.id).single();
  if (prospectError || !prospect?.phone) return { ok: false as const, message: "Prospect ou numéro introuvable." };
  if (prospect.do_not_contact || prospect.status === "do_not_call") return { ok: false as const, message: "Ce prospect ne doit plus être contacté." };
  const digits = String(prospect.phone).replace(/\D/g, "");
  const phone = digits.startsWith("33") ? `+${digits}` : digits.startsWith("0") ? `+33${digits.slice(1)}` : `+${digits}`;
  if (!/^\+33[1-9]\d{8}$/.test(phone)) return { ok: false as const, message: "Numéro français invalide." };
  const demoNumber = process.env.PUBLIC_DEMO_PHONE_NUMBER || process.env.PUBLIC_DEMO_OVH_NUMBER || "+33185099115";
  const suffix = demoNumber.replace(/\D/g, "").slice(-9);
  const { data: configs } = await supabaseAdmin.from("telephony_configs").select("business_id,ovh_number").not("ovh_number", "is", null);
  const business = configs?.find((row) => row.ovh_number?.replace(/\D/g, "").slice(-9) === suffix);
  if (!business) return { ok: false as const, message: "Ligne OVH de prospection introuvable." };
  try {
    const response = await fetch(`${gatewayUrl}/originate`, { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ to: phone, ovhNumber: demoNumber, businessId: business.business_id, callPurpose: "public_prospecting", prospectId: prospect.id, prospectContext: prospect.context || prospect.notes || "" }), signal: AbortSignal.timeout(12000) });
    const payload = await response.json().catch(() => ({})) as { message?: string };
    if (!response.ok) return { ok: false as const, message: payload.message || `Passerelle refusée (HTTP ${response.status}).` };
    await supabaseAdmin.from("sales_prospects").update({ status: "called", call_count: (prospect.call_count || 0) + 1, last_call_at: new Date().toISOString(), last_action: "Appel lancé depuis le superadmin", updated_at: new Date().toISOString() }).eq("id", prospect.id);
    return { ok: true as const, message: `Appel lancé vers ${phone}.` };
  } catch { return { ok: false as const, message: "Passerelle OVH injoignable." }; }
});
