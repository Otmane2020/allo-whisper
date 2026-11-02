import { EmailAPIError, sendLovableEmail } from "@lovable.dev/email-js";

/** Toutes les demandes clients (contact, support, activation de ligne, démo) sont acheminées ici. */
export const SUPPORT_FORWARD_TO = process.env["ADMIN_NOTIFICATION_EMAIL"]?.trim() || "benyahya.otmane@gmail.com";

const SITE_NAME = "AlloClient";
const SENDER_DOMAIN = "notify.alloclient.fr";
const FROM_DOMAIN = "alloclient.fr";

type EmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
  label?: string;
  idempotencyKey?: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" })[c]!);
}

function htmlToText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h1|h2|h3|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Resend prioritaire si configuré ; sinon conserve l'envoi Lovable existant. */
export async function sendEmail(input: EmailInput) {
  const resendKey = process.env["RESEND_API_KEY"]?.trim();
  if (resendKey) {
    const fromEmail = process.env["RESEND_FROM_EMAIL"]?.trim();
    if (!fromEmail) return { ok: false as const, error: "RESEND_FROM_EMAIL missing" };
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + resendKey,
          "Content-Type": "application/json",
          ...(input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : {}),
        },
        body: JSON.stringify({
          from: SITE_NAME + " <" + fromEmail + ">",
          to: Array.isArray(input.to) ? input.to : [input.to],
          subject: input.subject,
          html: input.html,
          text: htmlToText(input.html),
          ...(input.headers ? { headers: input.headers } : {}),
          ...(input.replyTo ? { reply_to: input.replyTo } : {}),
        }),
      });
      if (!response.ok) {
        console.error("[email/resend] send failed", response.status);
        return { ok: false as const, error: "Resend HTTP " + response.status };
      }
      const result = (await response.json()) as { id?: string };
      return { ok: true as const, id: result.id ?? null };
    } catch (error) {
      console.error("[email/resend] send failed", error instanceof Error ? error.message : "unknown");
      return { ok: false as const, error: "Resend unavailable" };
    }
  }

  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return { ok: false as const, error: "LOVABLE_API_KEY missing" };

  const recipients = Array.isArray(input.to) ? input.to : [input.to];

  try {
    await Promise.all(
      recipients.map((to) =>
        sendLovableEmail(
          {
            to,
            from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
            sender_domain: SENDER_DOMAIN,
            subject: input.subject,
            html: input.html,
            text: htmlToText(input.html),
            purpose: "transactional",
            label: input.label ?? "alloclient",
            idempotency_key: input.idempotencyKey || crypto.randomUUID(),
            ...(input.replyTo ? { reply_to: input.replyTo } : {}),
          },
          { apiKey, sendUrl: process.env["LOVABLE_SEND_URL"] },
        ),
      ),
    );
    return { ok: true as const, id: null };
  } catch (error) {
    if (error instanceof EmailAPIError && error.code === "recipient_suppressed") {
      return { ok: false as const, error: "recipient_suppressed" };
    }
    const message = error instanceof Error ? error.message : "envoi impossible";
    console.error("[email] envoi impossible", message);
    return { ok: false as const, error: message };
  }
}

export const emailTemplates = {
  supportReceived: (name: string, ticketId: string, subject: string) => ({
    subject: `[AlloClient #${ticketId.slice(0, 8)}] Demande reçue — ${subject}`,
    html: `<h2>Bonjour ${escapeHtml(name || "client")},</h2><p>Nous avons bien reçu votre demande.</p><p><strong>${escapeHtml(subject)}</strong></p><p>Notre équipe vous répondra dès que possible.</p><p>— L'équipe AlloClient</p>`,
  }),
  supportForward: (email: string, ticketId: string, subject: string, message: string) => ({
    to: SUPPORT_FORWARD_TO,
    subject: `[Nouveau ticket #${ticketId.slice(0, 8)}] ${subject}`,
    html: `<h2>Nouveau message support</h2><p><b>De :</b> ${escapeHtml(email)}</p><p><b>Ticket :</b> ${ticketId}</p><hr><p>${escapeHtml(message).replace(/\n/g,"<br>")}</p>`,
  }),
  supportReply: (ticketId: string, subject: string, message: string) => ({
    subject: `Re: [AlloClient #${ticketId.slice(0, 8)}] ${subject}`,
    html: `<p>${escapeHtml(message).replace(/\n/g,"<br>")}</p><hr><p>Support AlloClient</p>`,
  }),
  welcome: (name: string) => ({ subject: "Bienvenue sur AlloClient", html: `<h2>Bienvenue ${escapeHtml(name)} 👋</h2><p>Votre espace AlloClient est prêt.</p>` }),
  lineRequestReceived: (company: string, mode: string) => ({
    subject: "Votre demande de ligne AlloClient est enregistrée",
    html: `<h2>Demande enregistrée</h2><p>Bonjour ${escapeHtml(company || "client")},</p><p>Votre demande d'activation de ligne (${escapeHtml(mode)}) est bien enregistrée. Notre équipe la prend en charge et vous informe dès que la ligne est prête.</p><p>— L'équipe AlloClient</p>`,
  }),
  lineRequestForward: (email: string, company: string, details: string) => ({
    to: SUPPORT_FORWARD_TO,
    subject: `[Demande de ligne] ${company || email}`,
    html: `<h2>Nouvelle demande d'activation de ligne</h2><p><b>Client :</b> ${escapeHtml(company || "—")}</p><p><b>E-mail :</b> ${escapeHtml(email)}</p><hr><p>${escapeHtml(details).replace(/\n/g,"<br>")}</p>`,
  }),
  lineActivated: (number: string) => ({ subject: "Votre ligne AlloClient est active", html: `<h2>Votre ligne est active</h2><p>Numéro : <strong>${escapeHtml(number)}</strong></p>` }),
  paymentConfirmed: () => ({ subject: "Paiement AlloClient confirmé", html: "<h2>Merci !</h2><p>Votre paiement a bien été confirmé.</p>" }),
  paymentFailed: () => ({ subject: "Action requise — paiement AlloClient", html: "<h2>Paiement non abouti</h2><p>Veuillez mettre à jour votre moyen de paiement depuis votre espace.</p>" }),
  salesDemoConfirmed: (name: string, when: string, expert: string) => ({
    subject: "Votre démonstration AlloClient est confirmée",
    html: `<h2>Rendez-vous confirmé</h2><p>Bonjour ${escapeHtml(name || "client")},</p><p>Votre démonstration AlloClient avec <strong>${escapeHtml(expert)}</strong> est confirmée pour :</p><p style="font-size:18px"><strong>${escapeHtml(when)}</strong></p><p>Durée prévue : 30 minutes.</p><p>Nous utiliserons ce rendez-vous pour voir votre besoin et vous montrer comment configurer votre standard téléphonique.</p><p>— L'équipe AlloClient</p>`,
  }),
};
