import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";

const requestSchema = z.object({
  companyName: z.string().trim().min(2).max(150),
  website: z.string().trim().max(300).default(""),
  agentName: z.string().trim().max(100).default(""),
  contactEmail: z.string().trim().email().max(200),
  contactPhone: z.string().trim().min(8).max(40),
  contactName: z.string().trim().max(120).default(""),
  callVolume: z.enum(["moins-de-20", "20-100", "100-500", "plus-de-500", "inconnu"]),
  linePreference: z.enum(["existant", "nouveau", "a-definir"]),
  needs: z.string().trim().min(4).max(1500),
  comments: z.string().trim().max(2500).default(""),
});
export type QuoteRequest = z.infer<typeof requestSchema>;
export type QuoteRow = {
  business_id: string; company_name: string; website: string; agent_name: string;
  contact_email: string; contact_phone: string; contact_name: string;
  call_volume: string; line_preference: string; needs: string; comments: string;
  status: string; created_at: string; updated_at: string; notified_at: string | null;
};

function escapeHtml(value: string) {
  const replacement: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (c) => replacement[c] || c);
}

/** Une demande par compte. Aucun prix ni paiement n'est demandé durant l'onboarding. */
export const submitOnboardingQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: previous, error: lookupError } = await db.from("onboarding_quote_requests")
      .select("notified_at,status").eq("business_id", context.userId).maybeSingle();
    if (lookupError) return { ok: false as const, message: "Impossible de vérifier votre demande de devis." };
    if (previous && ["quoted", "accepted"].includes(previous.status)) {
      return { ok: false as const, message: "Une offre est déjà envoyée ou réglée. Contactez notre équipe pour modifier votre dossier." };
    }
    const now = new Date().toISOString();
    const { error } = await db.from("onboarding_quote_requests").upsert({
      business_id: context.userId,
      company_name: data.companyName,
      website: data.website,
      agent_name: data.agentName,
      contact_email: data.contactEmail,
      contact_phone: data.contactPhone,
      contact_name: data.contactName,
      call_volume: data.callVolume,
      line_preference: data.linePreference,
      needs: data.needs,
      comments: data.comments,
      updated_at: now,
      status: "new",
      ...(previous ? {} : { created_at: now }),
    }, { onConflict: "business_id" });
    if (error) {
      console.error("[quotes] save failed", error.code);
      return { ok: false as const, message: "Impossible d'enregistrer votre demande." };
    }

    // L'enregistrement est prioritaire : l'équipe peut retrouver la demande même si l'email échoue.
    const { error: progressError } = await db.from("onboarding_progress").upsert({
      user_id: context.userId,
      stage: "devis_envoye",
      updated_at: now,
    }, { onConflict: "user_id" });
    if (progressError) console.error("[quotes] progress update failed", progressError.code);

    if (!previous?.notified_at) {
      const { sendEmail, SUPPORT_FORWARD_TO } = await import("@/lib/email.server");
      const details = [
        ["Entreprise", data.companyName], ["Site", data.website], ["Contact", data.contactName],
        ["Email", data.contactEmail], ["Téléphone", data.contactPhone], ["Volume estimé", data.callVolume],
        ["Numéro", data.linePreference], ["Besoins", data.needs], ["Précisions", data.comments],
      ].map(([label, value]) => "<p><strong>" + label + " :</strong> " + escapeHtml(value || "—") + "</p>").join("");
      const sent = await sendEmail({
        to: SUPPORT_FORWARD_TO,
        subject: "[AlloClient] Nouvelle demande de devis — " + data.companyName.slice(0, 80),
        html: "<h2>Nouvelle demande de devis</h2>" + details,
        replyTo: data.contactEmail,
        idempotencyKey: "quote-request-" + context.userId,
      });
      if (sent.ok) {
        await db.from("onboarding_quote_requests").update({ notified_at: new Date().toISOString() })
          .eq("business_id", context.userId);
      } else {
        console.error("[quotes] notification failed", sent.error);
      }
    }
    return {
      ok: true as const,
      message: "Votre demande de devis est enregistrée. Notre équipe étudiera votre besoin et vous contactera.",
    };
  });

export const getMyOnboardingQuote = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("onboarding_quote_requests")
      .select("company_name,website,agent_name,contact_email,contact_phone,contact_name,call_volume,line_preference,needs,comments,status,updated_at")
      .eq("business_id", context.userId).maybeSingle();
    return { ok: !error, quote: data ?? null };
  });

export const listAdminQuotes = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("onboarding_quote_requests")
      .select("*").order("updated_at", { ascending: false }).limit(300);
    return {
      ok: !error,
      quotes: (data ?? []) as QuoteRow[],
      message: error ? "Demandes indisponibles." : "",
    };
  });

export const updateAdminQuoteStatus = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => z.object({
    businessId: z.string().uuid(),
    status: z.enum(["new","reviewing","approved","closed"]),
  }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await (supabaseAdmin as any).from("onboarding_quote_requests")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("business_id", data.businessId).in("status", ["new", "reviewing", "approved"])
      .select("status").maybeSingle();
    return { ok: !error && !!updated, message: error || !updated ? "Statut verrouillé : une offre a peut-être déjà été envoyée ou payée." : "Statut mis à jour." };
  });


const prospectionQuoteSchema = z.object({
  companyName: z.string().trim().min(2).max(150),
  contactEmail: z.string().trim().email().max(200),
  estimatedCalls: z.enum(["moins-de-100","100-500","500-2000","plus-de-2000","a-definir"]),
  needs: z.string().trim().min(4).max(2000),
});

export const submitProspectionQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => prospectionQuoteSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: prior, error: readError } = await db.from("prospection_quote_requests")
      .select("notified_at").eq("user_id", context.userId).maybeSingle();
    if (readError) return { ok: false as const, message: "Demande indisponible." };
    const { data: priorStatus, error: priorStatusError } = await db.from("prospection_quote_requests")
      .select("status").eq("user_id", context.userId).maybeSingle();
    if (priorStatusError) return { ok: false as const, message: "Demande indisponible." };
    if (["quoted", "accepted"].includes(priorStatus?.status)) return {
      ok: false as const, message: "Offre déjà envoyée ou réglée. Contactez notre équipe pour la modifier.",
    };
    const { error } = await db.from("prospection_quote_requests").upsert({
      user_id: context.userId,
      company_name: data.companyName,
      contact_email: data.contactEmail,
      estimated_calls: data.estimatedCalls,
      needs: data.needs,
      status: "new",
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) return { ok: false as const, message: "Impossible d'enregistrer le devis Prospection." };
    if (!prior?.notified_at) {
      const { sendEmail, SUPPORT_FORWARD_TO } = await import("@/lib/email.server");
      const email = await sendEmail({
        to: SUPPORT_FORWARD_TO,
        subject: "[AlloClient] Demande de devis Prospection — " + data.companyName,
        html: "<h2>Nouvelle demande de devis Prospection</h2>" +
          "<p>Entreprise : " + escapeHtml(data.companyName) + "</p>" +
          "<p>Email : " + escapeHtml(data.contactEmail) + "</p>" +
          "<p>Volume : " + escapeHtml(data.estimatedCalls) + "</p>" +
          "<p>Besoins : " + escapeHtml(data.needs) + "</p>",
        replyTo: data.contactEmail,
        idempotencyKey: "prospection-quote-" + context.userId,
      });
      if (email.ok) await db.from("prospection_quote_requests")
        .update({ notified_at: new Date().toISOString() }).eq("user_id", context.userId);
    }
    return { ok: true as const, message: "Demande enregistrée. Notre équipe vous contactera avec une proposition personnalisée." };
  });

export const listAdminProspectionQuotes = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("prospection_quote_requests")
      .select("*").order("updated_at", { ascending: false }).limit(300);
    return { ok: !error, quotes: (data ?? []) as Array<{
      user_id: string; company_name: string; contact_email: string; estimated_calls: string;
      needs: string; status: string; updated_at: string;
    }> };
  });

export const updateAdminProspectionQuoteStatus = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => z.object({
    userId: z.string().uuid(),
    status: z.enum(["new","reviewing","approved","closed"]),
  }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await (supabaseAdmin as any).from("prospection_quote_requests")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("user_id", data.userId).in("status", ["new", "reviewing", "approved"])
      .select("status").maybeSingle();
    return { ok: !error && !!updated, message: error || !updated ? "Offre en cours ou déjà réglée : modification impossible." : "Statut mis à jour." };
  });
