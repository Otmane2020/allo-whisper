import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

const sql = read("../supabase/migrations/20261102151000_custom_stripe_offers.sql");
const admin = read("../src/lib/custom-quote.functions.ts");
const completion = read("../src/lib/custom-quote.server.ts");
const ui = read("../src/routes/superadmin.devis.tsx");
const editor = read("../src/components/superadmin/custom-offer-editor.tsx");
const standardWebhook = read("../src/routes/api/public/stripe-webhook.ts");
const prospectingWebhook = read("../src/routes/api/public/prospection-stripe-webhook.ts");

test("offre privée: montants validés, RLS, index d'unicité pour une offre ouverte", () => {
  assert.match(sql, /custom_quote_offers/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/i);
  assert.match(sql, /REVOKE ALL .* FROM anon, authenticated/i);
  assert.match(sql, /WHERE status='sent'/);
  assert.match(admin, /requireSuperAdmin/);
  assert.match(admin, /requireSupabaseAuth/);
  assert.match(admin, /amountCents: z.number\(\)\.int\(\)\.min\(50\)/);
});

test("checkout Stripe créé seulement après approbation administrative", () => {
  assert.match(admin, /request\.status !== "approved"/);
  assert.match(admin, /"line_items\[0\]\[price_data\]\[currency\]": "eur"/);
  assert.match(admin, /"line_items\[0\]\[price_data\]\[unit_amount\]": data.amountCents/);
  assert.match(admin, /"metadata\[offer_id\]": offer.id/);
  assert.match(admin, /idempotencyKey: "allo-custom-quote-" \+ offer.id/);
  assert.match(admin, /sendEmail/);
  assert.match(admin, /emailed: false|emailed = false/);
  assert.match(editor, /Créer et envoyer le Checkout/);
  assert.match(ui, /CustomOfferEditor/);
});

test("webhooks vérifient leur signature et activent uniquement le bon checkout payé", () => {
  assert.ok(standardWebhook.indexOf("verifyStripeSignature") < standardWebhook.indexOf("handleEvent"));
  assert.match(standardWebhook, /completeCustomQuoteSession/);
  assert.match(prospectingWebhook, /verifyStripeSignature/);
  assert.match(prospectingWebhook, /completeCustomQuoteSession/);
  assert.match(completion, /session\.payment_status !== "paid"/);
  assert.match(completion, /offer\.stripe_checkout_session_id !== session\.id/);
  assert.match(completion, /custom_quote_amount_mismatch/);
  assert.match(completion, /status: "paid"/);
  assert.match(completion, /status: "accepted"/);
});

test("droits : l'offre approuvée ne suffit pas à déverrouiller le dashboard", () => {
  const source = read("../src/lib/customer-access.server.ts");
  assert.match(source, /custom_quote_offers/);
  assert.match(source, /quote\.data\?\.status === "accepted" && !offers\.data/);
  const customer = read("../src/components/dashboard/pending-offer-panel.tsx");
  assert.match(customer, /getMyCustomOffers/);
  assert.match(customer, /Consulter et payer avec Stripe/);
});

test("offres personnalisées conservées côté serveur et annulation réelle des sessions Stripe", () => {
  assert.match(admin, /\/checkout\/sessions\/.*\/expire/);
  assert.match(completion, /syncProspectionCustomSubscription/);
  const usage = read("../src/lib/usage.server.ts");
  assert.match(usage, /custom_quote/);
  assert.match(usage, /unlimited_outgoing/);
});
