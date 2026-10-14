import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const listSalesAgenda = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const base = "id,name,email,phone,activity,preferred_date,call_id,source,prospect_id,status,need,note,created_at,updated_at";
    const withScheduled = await supabaseAdmin
      .from("public_demo_meetings")
      .select(`${base},scheduled_at`)
      .order("created_at", { ascending: false })
      .limit(500);
    if (!withScheduled.error) {
      return { ok: true as const, meetings: withScheduled.data ?? [] };
    }
    const fallback = await supabaseAdmin
      .from("public_demo_meetings")
      .select(base)
      .order("created_at", { ascending: false })
      .limit(500);
    if (fallback.error) return { ok: false as const, message: fallback.error.message, meetings: [] };
    return {
      ok: true as const,
      meetings: (fallback.data ?? []).map((meeting: any) => ({
        ...meeting,
        scheduled_at: meeting.preferred_date || null,
      })),
    };
  });

const manualDemoInput = z.object({
  prospectId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100),
  email: z.union([z.string().trim().email().max(200), z.literal("")]).default(""),
  emailVerified: z.boolean().default(false),
  phone: z.string().trim().max(30).default(""),
  activity: z.string().trim().max(200).default(""),
  need: z.string().trim().max(1000).default("Démonstration Allô Client"),
  // Toujours une date/heure locale Europe/Paris, pas celle du navigateur.
  parisSlot: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:(00|30)$/),
});
const demoParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris", weekday: "short", hour: "2-digit",
  minute: "2-digit", hourCycle: "h23",
});
function parseParisDemoSlot(value: string) {
  // Convertit une heure locale Paris en UTC (y compris heure d'été).
  const naive = new Date(value + ":00Z");
  if (Number.isNaN(naive.getTime())) throw new Error("Date invalide");
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(naive);
  const v = Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, p.value]));
  const parisAsUtc = Date.UTC(Number(v.year), Number(v.month)-1, Number(v.day), Number(v.hour), Number(v.minute));
  const candidate = new Date(naive.getTime() - (parisAsUtc - naive.getTime()));
  if (candidate <= new Date()) throw new Error("Choisissez une date future");
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(candidate).replace(" ", "T");
  if (local !== value) throw new Error("Heure de Paris invalide");
  const w = Object.fromEntries(demoParts.formatToParts(candidate).filter(p => p.type !== "literal").map(p => [p.type,p.value]));
  if (!["Mon","Tue","Wed","Thu","Fri"].includes(String(w.weekday)) || Number(w.hour) < 10 || Number(w.hour) > 15 || (Number(w.hour) === 15 && Number(w.minute) > 0))
    throw new Error("Les démonstrations sont du lundi au vendredi, de 10 h à 15 h (dernier départ)");
  return candidate;
}

export const getSalesProspectForDemo = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { data: prospect, error } = await supabaseAdmin.from("sales_prospects")
      .select("id,company_name,contact_name,email,phone,activity").eq("id", data.id).single();
    if (error || !prospect) throw new Error("Prospect introuvable");
    return prospect;
  });

export const createSalesDemoFromAdmin = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((data: unknown) => manualDemoInput.parse(data))
  .handler(async ({ data }) => {
    if (!data.email && !data.phone) throw new Error("Renseignez au moins l'e-mail ou le téléphone");
    const slot = parseParisDemoSlot(data.parisSlot);
    const db = supabaseAdmin as any;
    const { data: existing, error: existingError } = await db.from("public_demo_meetings")
      .select("preferred_date").in("status", ["requested","confirmed"]).limit(1000);
    if (existingError) throw new Error("Impossible de vérifier les disponibilités");
    if ((existing ?? []).some((item: any) =>
      item.preferred_date && Math.abs(new Date(item.preferred_date).getTime() - slot.getTime()) < 30*60*1000))
      throw new Error("Créneau déjà pris : choisissez une autre heure");
    const confirmed = Boolean(data.email && data.emailVerified);
    const row = {
      name: data.name, email: data.email.toLowerCase(), phone: data.phone,
      activity: data.activity, preferred_date: slot.toISOString(),
      scheduled_at: slot.toISOString(), source: "superadmin",
      prospect_id: data.prospectId ?? null, call_id: null,
      need: data.need, note: "Expert démo : Ben",
      status: confirmed ? "confirmed" : "requested",
    };
    let { data: saved, error } = await db.from("public_demo_meetings").insert(row).select("id,status").single();
    if (error && /scheduled_at/i.test(String(error.message ?? ""))) {
      const { scheduled_at: _scheduled, ...fallback } = row;
      ({ data: saved, error } = await db.from("public_demo_meetings").insert(fallback).select("id,status").single());
    }
    if (error) throw new Error("Enregistrement impossible : " + error.message);
    if (data.prospectId) {
      await db.from("sales_prospects").update({
        status: confirmed ? "demo_planifiee" : "plus_tard",
        funnel_stage: confirmed ? "demo_planifiee" : "plus_tard",
        last_action: (confirmed ? "Démo confirmée " : "Demande de démo à compléter ") + slot.toISOString(),
      }).eq("id", data.prospectId);
    }
    let emailSent = false;
    if (confirmed) {
      try {
        const { sendEmail, emailTemplates } = await import("@/lib/email.server");
        const when = new Intl.DateTimeFormat("fr-FR", {
          timeZone: "Europe/Paris", dateStyle: "full", timeStyle: "short",
        }).format(slot);
        const message = emailTemplates.salesDemoConfirmed(data.name, when, "Ben");
        const mailResult = await sendEmail({
          to: data.email, subject: message.subject, html: message.html,
          label: "sales-demo-confirmed", idempotencyKey: "sales-demo-" + saved.id,
        });
        emailSent = mailResult.ok;
      } catch (error) {
        console.error("[sales-demo] manual booking created but email failed", error);
      }
    }
    return { ok: true as const, confirmed, emailSent, id: saved.id };
  });

const completeDemoEmailInput = z.object({
  id: z.string().uuid(),
  email: z.string().trim().toLowerCase().email().max(200),
});
export const saveSalesDemoEmail = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((data: unknown) => completeDemoEmailInput.parse(data))
  .handler(async ({ data }) => {
    const db = supabaseAdmin as any;
    const { data: previous, error: readError } = await db.from("public_demo_meetings")
      .select("id,name,preferred_date,prospect_id,status,email")
      .eq("id", data.id).single();
    if (readError || !previous) throw new Error("Demande introuvable");
    if (["cancelled", "completed"].includes(previous.status))
      throw new Error("Impossible de modifier une demande annulée ou terminée");
    const { error } = await db.from("public_demo_meetings")
      .update({ email: data.email, status: "confirmed", updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error("Adresse non enregistrée : " + error.message);
    if (previous.prospect_id) {
      await db.from("sales_prospects").update({
        status: "demo_planifiee", funnel_stage: "demo_planifiee",
        last_action: "Démo confirmée et e-mail vérifié",
        updated_at: new Date().toISOString(),
      }).eq("id", previous.prospect_id);
    }
    let emailSent = false;
    try {
      const { sendEmail, emailTemplates } = await import("@/lib/email.server");
      const when = new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Europe/Paris", dateStyle: "full", timeStyle: "short",
      }).format(new Date(previous.preferred_date));
      const mail = emailTemplates.salesDemoConfirmed(previous.name || "client", when, "Ben");
      const response = await sendEmail({
        to: data.email, subject: mail.subject, html: mail.html,
        label: "sales-demo-confirmed",
        idempotencyKey: `sales-demo-email-${data.id}-${data.email}`,
      });
      emailSent = response.ok;
    } catch (error) {
      console.error("[sales-demo] email updated but delivery failed", error);
    }
    return { ok: true as const, emailSent };
  });

const statusInput = z.object({ id: z.string().uuid(), status: z.enum(["requested","confirmed","completed","cancelled"]) });
export const updateSalesMeetingStatus = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((data) => statusInput.parse(data))
  .handler(async ({ data }) => {
    const { data: row, error } = await supabaseAdmin.from("public_demo_meetings")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id).select("*").single();
    return error ? { ok: false as const, message: error.message } : { ok: true as const, meeting: row };
  });

export const listVoiceLearning = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { data, error } = await supabaseAdmin.from("voice_learning_events")
      .select("id,call_id,call_purpose,prospect_id,event_type,payload,created_at")
      .order("created_at", { ascending: false }).limit(500);
    if (error) return { ok: false as const, message: error.message, events: [], summary: {} };
    const events = data ?? [];
    const standardEnded = events.filter(
      (event: any) => event.event_type === "call_ended" && (event.call_purpose || "standard") === "standard",
    );
    const outcomes = standardEnded
      .map((event: any) => event.payload?.service_outcome)
      .filter((value: any) => value && typeof value === "object");

    const toolUsed = (name: string) =>
      outcomes.filter((outcome: any) =>
        Array.isArray(outcome.tools) &&
        outcome.tools.some((tool: any) => tool?.name === name && tool?.success === true),
      ).length;

    const summary: Record<string, number> = {
      "Appels Standard": standardEnded.length,
      "Résolus sans escalade": outcomes.filter(
        (outcome: any) =>
          outcome.reason === "fin_normale" &&
          outcome.transferred !== true &&
          outcome.callback_created !== true &&
          outcome.appointment_created !== true &&
          Number(outcome.tool_failures ?? 0) === 0,
      ).length,
      "Transferts humains": outcomes.filter((outcome: any) => outcome.transferred === true).length,
      "Rappels créés": outcomes.filter((outcome: any) => outcome.callback_created === true).length,
      "RDV demandés": outcomes.filter((outcome: any) => outcome.appointment_created === true).length,
      "Appels avec échec outil": outcomes.filter((outcome: any) => Number(outcome.tool_failures ?? 0) > 0).length,
      "Commandes consultées": toolUsed("get_order_status") + toolUsed("find_recent_orders"),
      "Recherches produit": toolUsed("search_catalog"),
      "Vérifications stock": toolUsed("check_stock"),
    };
    return { ok: true as const, events, summary };
  });
