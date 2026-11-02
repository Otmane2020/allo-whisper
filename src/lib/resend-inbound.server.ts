import { createHmac, timingSafeEqual } from "node:crypto";

export type ResendReceivedEvent = {
  type: "email.received";
  data: {
    email_id: string;
    from: string;
    to: string[];
    subject: string;
    message_id?: string;
    created_at?: string;
    attachments?: unknown[];
  };
};

/** Resend signe les webhooks avec Svix (id.timestamp.rawBody). */
export function verifyResendWebhook(
  rawBody: string,
  headers: Headers,
  webhookSecret: string | undefined,
  now = Date.now(),
): boolean {
  if (!webhookSecret?.startsWith("whsec_")) return false;

  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signatures = headers.get("svix-signature");
  if (!id || !timestamp || !/^\d+$/.test(timestamp) || !signatures) return false;

  const timestampMs = Number(timestamp) * 1000;
  if (!Number.isFinite(timestampMs) || Math.abs(now - timestampMs) > 5 * 60 * 1000) return false;

  const secret = Buffer.from(webhookSecret.slice("whsec_".length), "base64");
  if (secret.length < 16) return false;
  const expected = createHmac("sha256", secret)
    .update(id + "." + timestamp + "." + rawBody, "utf8")
    .digest();

  return signatures.split(/\s+/).some((entry) => {
    const [version, encoded] = entry.split(",", 2);
    if (version !== "v1" || !encoded) return false;
    const supplied = Buffer.from(encoded, "base64");
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  });
}

function htmlEscape(value: string): string {
  const replacements: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (character) => replacements[character] || character);
}

export function formatResendReceivedNotification(
  event: ResendReceivedEvent,
  receivedText: string | null | undefined,
): { subject: string; html: string } {
  const subject = (event.data.subject || "(sans objet)").slice(0, 180);
  const sender = (event.data.from || "(inconnu)").slice(0, 320);
  const recipients = event.data.to.join(", ").slice(0, 600);
  const text = receivedText?.trim().slice(0, 2500) ?? "";
  const attachmentCount = event.data.attachments?.length ?? 0;

  return {
    subject: "[AlloClient] Nouvel email reçu : " + subject.slice(0, 120),
    html: [
      "<h2>Nouvel email reçu sur AlloClient</h2>",
      "<p><strong>Expéditeur :</strong> " + htmlEscape(sender) + "</p>",
      "<p><strong>Destinataire :</strong> " + htmlEscape(recipients) + "</p>",
      "<p><strong>Objet :</strong> " + htmlEscape(subject) + "</p>",
      "<p><strong>Pièces jointes :</strong> " + attachmentCount + " (à consulter dans Resend)</p>",
      text ? "<h3>Aperçu du message</h3><p style=\"white-space:pre-wrap\">" + htmlEscape(text) + "</p>" : "",
      "<p>Message archivé dans la section Emails reçus de Resend.</p>",
    ].join(""),
  };
}
