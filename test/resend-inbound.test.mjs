import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  verifyResendWebhook,
  formatResendReceivedNotification,
} from "../src/lib/resend-inbound.server.ts";

const key = Buffer.from("a-test-resend-webhook-signing-secret-123");
const secret = "whsec_" + key.toString("base64");
const now = 1_800_000_000_000;

function signedHeaders(body, signedAt = now, signatureOverride) {
  const id = "msg_123456789";
  const timestamp = String(Math.floor(signedAt / 1000));
  const signature = createHmac("sha256", key)
    .update(id + "." + timestamp + "." + body)
    .digest("base64");
  return new Headers({
    "svix-id": id,
    "svix-timestamp": timestamp,
    "svix-signature": "v1," + (signatureOverride ?? signature),
  });
}

test("Resend : signature officielle valide sur le corps brut", () => {
  const raw = JSON.stringify({ type: "email.received", data: { email_id: "abc123" } });
  assert.equal(verifyResendWebhook(raw, signedHeaders(raw), secret, now), true);
  assert.equal(verifyResendWebhook(raw + " ", signedHeaders(raw), secret, now), false);
});

test("Resend : rejette secret absent, signature invalide, timestamp périmé", () => {
  const raw = "{}";
  assert.equal(verifyResendWebhook(raw, signedHeaders(raw), undefined, now), false);
  assert.equal(verifyResendWebhook(raw, signedHeaders(raw, now, "invalid"), secret, now), false);
  assert.equal(verifyResendWebhook(raw, signedHeaders(raw, now - 600_000), secret, now), false);
});

test("Notification : échappe le contenu d'un expéditeur non fiable", () => {
  const event = {
    type: "email.received",
    data: {
      email_id: "b2cc4f92-1234-5678-9999-123456789012",
      from: "<script>alert(1)</script>",
      to: ["support@example.com"],
      subject: '<img src=x onerror=alert(1)>',
      attachments: [{ filename: "file.pdf" }],
    },
  };
  const mail = formatResendReceivedNotification(event, "<img onerror=alert(1)> Bonjour");
  assert.doesNotMatch(mail.html, /<script>|<img src=x/);
  assert.match(mail.html, /&lt;script&gt;/);
  assert.match(mail.html, /1 \(à consulter dans Resend\)/);
  assert.match(mail.html, /&lt;img/);
});
