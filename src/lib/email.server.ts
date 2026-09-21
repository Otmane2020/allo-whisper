const SUPPORT_FORWARD_TO = "oben.rockman@gmail.com";
const DEFAULT_FROM = process.env["SUPPORT_FROM_EMAIL"] || "AlloClient <support@alloclient.fr>";

type EmailInput = { to: string | string[]; subject: string; html: string; replyTo?: string };

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" })[c]!);
}

export async function sendEmail(input: EmailInput) {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) return { ok: false as const, error: "RESEND_API_KEY missing" };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: DEFAULT_FROM, to: input.to, subject: input.subject, html: input.html, reply_to: input.replyTo }),
  });
  if (!response.ok) return { ok: false as const, error: await response.text() };
  const data = await response.json() as { id?: string };
  return { ok: true as const, id: data.id ?? null };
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
  lineActivated: (number: string) => ({ subject: "Votre ligne AlloClient est active", html: `<h2>Votre ligne est active</h2><p>Numéro : <strong>${escapeHtml(number)}</strong></p>` }),
  paymentConfirmed: () => ({ subject: "Paiement AlloClient confirmé", html: "<h2>Merci !</h2><p>Votre paiement a bien été confirmé.</p>" }),
  paymentFailed: () => ({ subject: "Action requise — paiement AlloClient", html: "<h2>Paiement non abouti</h2><p>Veuillez mettre à jour votre moyen de paiement depuis votre espace.</p>" }),
};
