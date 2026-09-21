import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const createSchema = z.object({
  name: z.string().trim().max(100).default(""),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(10000),
});

export const createSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => createSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: profile } = await context.supabase.from("profiles").select("email,company_name").eq("id", context.userId).maybeSingle();
    const email = profile?.email || (context.claims as { email?: string } | null)?.email;
    if (!email) return { ok: false as const, message: "Adresse email introuvable." };

    const { data: ticket, error } = await context.supabase.from("support_tickets").insert({
      business_id: context.userId, requester_name: data.name || profile?.company_name || null,
      requester_email: email, subject: data.subject,
    }).select("id").single();
    if (error || !ticket) return { ok: false as const, message: "Impossible de créer la demande." };

    await context.supabase.from("support_messages").insert({
      ticket_id: ticket.id, direction: "inbound", sender_email: email,
      recipient_email: "support@alloclient.fr", body: data.message,
    });

    const { emailTemplates, sendEmail } = await import("@/lib/email.server");
    const receipt = emailTemplates.supportReceived(data.name || profile?.company_name || "", ticket.id, data.subject);
    await Promise.all([
      sendEmail({ to: email, ...receipt }),
      sendEmail({ ...emailTemplates.supportForward(email, ticket.id, data.subject, data.message), replyTo: email }),
    ]);
    return { ok: true as const, ticketId: ticket.id, message: "Votre demande a bien été envoyée." };
  });

export const listMySupportTickets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("support_tickets")
      .select("id,subject,status,priority,created_at,updated_at")
      .eq("business_id", context.userId).order("created_at", { ascending: false });
    return { ok: !error, tickets: data ?? [] };
  });


export const getMySupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ ticketId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: ticket, error } = await context.supabase.from("support_tickets")
      .select("id,subject,status,priority,created_at,updated_at")
      .eq("id", data.ticketId).eq("business_id", context.userId).maybeSingle();
    if (error || !ticket) return { ok: false as const, ticket: null, messages: [] };
    const { data: messages, error: messagesError } = await context.supabase.from("support_messages")
      .select("id,direction,sender_email,recipient_email,body,created_at")
      .eq("ticket_id", data.ticketId).order("created_at", { ascending: true });
    return { ok: !messagesError, ticket, messages: messages ?? [] };
  });
