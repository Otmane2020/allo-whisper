import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const listSupportMailbox = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { data: tickets, error } = await supabaseAdmin.from("support_tickets")
      .select("id,requester_name,requester_email,subject,status,priority,created_at,updated_at")
      .order("updated_at", { ascending: false }).limit(200);
    if (error) return { ok: false as const, tickets: [], messages: [] };
    const ids = (tickets ?? []).map(t => t.id);
    const { data: messages } = ids.length ? await supabaseAdmin.from("support_messages")
      .select("id,ticket_id,direction,sender_email,recipient_email,body,created_at")
      .in("ticket_id", ids).order("created_at", { ascending: true }) : { data: [] };
    return { ok: true as const, tickets: tickets ?? [], messages: messages ?? [] };
  });

const replySchema = z.object({ ticketId: z.string().uuid(), message: z.string().trim().min(1).max(10000) });
export const replySupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => replySchema.parse(input))
  .handler(async ({ data }) => {
    const { data: ticket } = await supabaseAdmin.from("support_tickets")
      .select("id,requester_email,subject").eq("id", data.ticketId).single();
    if (!ticket) return { ok: false as const, message: "Ticket introuvable." };
    const { emailTemplates, sendEmail } = await import("@/lib/email.server");
    const email = await sendEmail({ to: ticket.requester_email, ...emailTemplates.supportReply(ticket.id, ticket.subject, data.message) });
    if (!email.ok) return { ok: false as const, message: "Email non envoyé : " + email.error };
    await supabaseAdmin.from("support_messages").insert({
      ticket_id: ticket.id, direction: "outbound", sender_email: "support@alloclient.fr",
      recipient_email: ticket.requester_email, body: data.message, provider_message_id: email.id,
    });
    await supabaseAdmin.from("support_tickets").update({ status: "pending", updated_at: new Date().toISOString() }).eq("id", ticket.id);
    return { ok: true as const, message: "Réponse envoyée." };
  });

export const setSupportTicketStatus = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => z.object({ticketId:z.string().uuid(),status:z.enum(["open","pending","closed"])}).parse(input))
  .handler(async ({ data }) => {
    const { error } = await supabaseAdmin.from("support_tickets").update({status:data.status,updated_at:new Date().toISOString()}).eq("id",data.ticketId);
    return { ok: !error, message: error ? "Mise à jour impossible." : "Statut mis à jour." };
  });
