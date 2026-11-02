import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";

export type AdminEmail = {
  id: string;
  provider_email_id: string | null;
  direction: "inbound" | "outbound";
  sender_address: string;
  recipient_addresses: string[];
  subject: string;
  body_text: string;
  reply_to_email_id: string | null;
  message_id: string | null;
  attachments: Array<{ id?: string; filename?: string; content_type?: string }>;
  send_status: "received" | "sent" | "failed";
  is_read: boolean;
  is_archived: boolean;
  received_at: string;
};

const emailAddress = z.string().trim().email().max(320);
const sendSchema = z.object({
  to: emailAddress,
  subject: z.string().trim().min(1).max(240),
  body: z.string().trim().min(1).max(30000),
  replyToEmailId: z.string().uuid().optional(),
  clientRequestId: z.string().uuid(),
});

const changeSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["read", "unread", "archive", "restore"]),
});

function escapeHtml(value: string): string {
  const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (char) => map[char] || char);
}

export const listAdminEmails = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data, error } = await db.from("admin_emails")
      .select("id,provider_email_id,direction,sender_address,recipient_addresses,subject,body_text,reply_to_email_id,message_id,attachments,send_status,is_read,is_archived,received_at")
      .order("received_at", { ascending: false })
      .limit(300);
    if (error) {
      console.error("[admin-emails] list failed", error.code);
      return { ok: false as const, emails: [] as AdminEmail[], message: "Messagerie indisponible." };
    }
    return { ok: true as const, emails: (data ?? []) as AdminEmail[] };
  });

export const updateAdminEmail = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => changeSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const patch = data.action === "archive" ? { is_archived: true }
      : data.action === "restore" ? { is_archived: false }
      : { is_read: data.action === "read" };
    const { data: updated, error } = await db.from("admin_emails").update(patch)
      .eq("id", data.id).select("id").maybeSingle();
    return {
      ok: !error && !!updated,
      message: error ? "Modification impossible." : !updated ? "Email introuvable." : "Modifié.",
    };
  });

export const sendAdminEmail = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => sendSchema.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env["RESEND_API_KEY"]?.trim();
    const from = process.env["RESEND_FROM_EMAIL"]?.trim();
    if (!apiKey || !from) return {
      ok: false as const,
      message: "Configurer RESEND_API_KEY et RESEND_FROM_EMAIL sur le serveur pour envoyer des emails.",
    };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: existing, error: existingError } = await db.from("admin_emails")
      .select("id,provider_email_id").eq("idempotency_key", data.clientRequestId).maybeSingle();
    if (existingError) return { ok: false as const, message: "Boîte envoyés indisponible." };
    if (existing) return { ok: true as const, message: "Email déjà envoyé.", id: existing.id as string };

    let inReplyTo: string | null = null;
    let linkedId: string | null = null;
    if (data.replyToEmailId) {
      const { data: original, error } = await db.from("admin_emails")
        .select("id,message_id").eq("id", data.replyToEmailId).maybeSingle();
      if (error || !original) return { ok: false as const, message: "Message d'origine introuvable." };
      inReplyTo = original.message_id;
      linkedId = original.id;
    }

    const html = "<div style=\"font-family:Arial,sans-serif;white-space:pre-wrap\">" +
      escapeHtml(data.body) + "</div>";
    const { sendEmail } = await import("@/lib/email.server");
    const delivery = await sendEmail({
      to: data.to,
      subject: data.subject,
      html,
      label: "superadmin-email",
      idempotencyKey: "admin-email-" + data.clientRequestId,
      ...(inReplyTo ? { headers: { "In-Reply-To": inReplyTo, References: inReplyTo } } : {}),
    });
    if (!delivery.ok) return { ok: false as const, message: "Resend : " + delivery.error };

    const { data: inserted, error } = await db.from("admin_emails").upsert({
      idempotency_key: data.clientRequestId,
      provider_email_id: delivery.id || null,
      direction: "outbound",
      sender_address: from,
      recipient_addresses: [data.to],
      subject: data.subject,
      body_text: data.body,
      reply_to_email_id: linkedId,
      send_status: "sent",
      is_read: true,
    }, { onConflict: "idempotency_key", ignoreDuplicates: true }).select("id").maybeSingle();

    if (error) {
      console.error("[admin-emails] sent but failed to save", error.code);
      return { ok: false as const, message: "Email accepté par Resend, mais impossible de l'enregistrer dans Envoyés. Ne pas renvoyer avec un nouvel identifiant." };
    }
    return { ok: true as const, message: "Email envoyé avec Resend.", id: inserted?.id ?? null };
  });


/** Import manuel des derniers emails entrants arrivés avant la mise en service du webhook. */
export const syncResendReceivedEmails = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const apiKey = process.env["RESEND_API_KEY"]?.trim();
    if (!apiKey) return { ok: false as const, message: "RESEND_API_KEY absente.", imported: 0 };
    const headers = { Authorization: "Bearer " + apiKey };
    try {
      const response = await fetch("https://api.resend.com/emails/receiving?limit=30", {
        headers, signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) return {
        ok: false as const,
        message: "Impossible de lire les emails Resend (HTTP " + response.status + ").",
        imported: 0,
      };
      type ReceivedHeader = {
        id: string;
        from: string;
        to: string[];
        subject: string;
        created_at: string;
        message_id?: string;
        attachments?: Array<{ id?: string; filename?: string; content_type?: string }>;
      };
      const listing = (await response.json()) as { data?: ReceivedHeader[]; has_more?: boolean };
      const incoming = (listing.data ?? []).filter((item) =>
        typeof item.id === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(item.id));
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const db = supabaseAdmin as any;
      const { data: existing, error } = incoming.length
        ? await db.from("admin_emails").select("provider_email_id")
            .in("provider_email_id", incoming.map((item) => item.id))
        : { data: [], error: null };
      if (error) return { ok: false as const, message: "Lecture de la boîte impossible.", imported: 0 };
      const known = new Set<string>((existing ?? []).map((item: { provider_email_id: string }) => item.provider_email_id));
      let imported = 0;
      for (const item of incoming.filter((item) => !known.has(item.id))) {
        const full = await fetch("https://api.resend.com/emails/receiving/" + encodeURIComponent(item.id), {
          headers, signal: AbortSignal.timeout(10000),
        });
        if (!full.ok) continue;
        const body = (await full.json()) as { text?: string | null; html?: string | null };
        const text = body.text?.trim()
          ? body.text.slice(0, 50000)
          : body.html
            ? body.html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
              .replace(/<br\s*\/?>|<\/(p|div|li)>/gi, "\n").replace(/<[^>]*>/g, "")
              .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
              .replace(/&gt;/g, ">").slice(0, 50000)
            : "(Aucun contenu texte disponible)";
        const { error: insertError } = await db.from("admin_emails").upsert({
          provider_email_id: item.id,
          direction: "inbound",
          sender_address: String(item.from || ""),
          recipient_addresses: Array.isArray(item.to) ? item.to : [],
          subject: String(item.subject || "(sans objet)"),
          body_text: text,
          message_id: item.message_id || null,
          attachments: Array.isArray(item.attachments) ? item.attachments.slice(0, 30) : [],
          send_status: "received",
          is_read: false,
          notification_sent_at: new Date().toISOString(), // Synchronisation ancienne : pas de notification rétroactive.
          received_at: item.created_at && !Number.isNaN(Date.parse(item.created_at))
            ? item.created_at : new Date().toISOString(),
        }, { onConflict: "provider_email_id", ignoreDuplicates: true });
        if (!insertError) imported++;
      }
      return { ok: true as const, message: imported + " email(s) historique(s) importé(s).", imported, hasMore: !!listing.has_more };
    } catch {
      return { ok: false as const, message: "Synchronisation Resend impossible.", imported: 0 };
    }
  });
