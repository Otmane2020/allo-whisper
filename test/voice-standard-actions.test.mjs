import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendVerifiedVoiceOrderNote } from "../src/lib/voice-order-notes.server.ts";
import { voiceToolRequest, validateToolArgs } from "../src/lib/voice-tool-validation.ts";

const business = "11111111-1111-4111-8111-111111111111";
const storeId = "22222222-2222-4222-8222-222222222222";
const input = { business_id: business, call_id: "test-call-42" };
const email = "customer@example.com";
const identity_hash = createHash("sha256").update(email).digest("hex");
const args = { order_number: "#1042", identity_hash, note: "Livrer à la réception", confirmed: true };
function dbFixture({ canWrite = true, orderExists = true, callExists = true, platform = "shopify" } = {}) {
  const checks = [];
  const records = {
    calls: callExists ? { call_sid: input.call_id } : null,
    voice_orders: orderExists ? [{ reference: "#1042", source_store_id: storeId }] : [],
    stores: canWrite ? {
      id: storeId, user_id: business, platform, status: "connected",
      domain: "valid-store.myshopify.com", api_key: "key", api_secret: null,
      api_version: "2026-01", access_orders: true, access_write: true,
    } : null,
  };
  const db = { from(table) {
    const query = {
      select() { return this; },
      eq(col, value) { checks.push([table, col, value]); return this; },
      in(col, value) { checks.push([table, col, value]); return this; },
      limit() { return Promise.resolve({ data: records[table], error: null }); },
      maybeSingle() { return Promise.resolve({ data: records[table], error: null }); },
    };
    return query;
  } };
  return { db, checks };
}

test("le standard seul peut demander une note de commande", () => {
  const base = { business_id: business, call_id: input.call_id, call_purpose: "standard", tool: "add_order_note", arguments: {} };
  assert.equal(voiceToolRequest.parse(base).tool, "add_order_note");
  assert.throws(() => voiceToolRequest.parse({ ...base, call_purpose: "cold_prospecting", prospect_id: business }));
  assert.throws(() => voiceToolRequest.parse({ ...base, call_purpose: "public_prospecting", business_id: "00000000-0000-0000-0000-000000000000" }));
});

test("le serveur ne transmet jamais l'e-mail brut aux outils commandes", () => {
  const parsed = validateToolArgs("add_order_note", {
    order_number: "#1042", identity: "CUSTOMER@EXAMPLE.COM", note: "Dépôt à la réception", confirmed: true,
  });
  assert.equal(parsed.identity_hash, identity_hash);
  assert.equal("identity" in parsed, false);
  assert.throws(() => validateToolArgs("add_order_note", { order_number: "#1042", identity: email, note: "Texte valide", confirmed: false }));
});

test("aucune écriture sans confirmation orale explicite", async () => {
  const { db, checks } = dbFixture();
  const result = await appendVerifiedVoiceOrderNote(db, input, { ...args, confirmed: false }, async () => { throw Error("unexpected"); });
  assert.equal(result.saved, false);
  assert.equal(checks.length, 0);
});

test("la commande et l'appel doivent appartenir à la même entreprise", async () => {
  for (const state of [{ callExists: false }, { orderExists: false }, { canWrite: false }]) {
    const { db } = dbFixture(state);
    const result = await appendVerifiedVoiceOrderNote(db, input, args, async () => { throw Error("unexpected"); });
    assert.equal(result.saved, false);
  }
});

test("Shopify : note ajoutée sans écraser la note existante après double vérification", async () => {
  const { db, checks } = dbFixture();
  const queries = [];
  const shopify = async (store, query, variables) => {
    queries.push({ query, variables });
    if (query.startsWith("query("))
      return { orders: { nodes: [{ id: "gid://shopify/Order/42", name: "#1042", email, note: "À préparer" }] } };
    return { orderUpdate: { userErrors: [], order: { id: "gid://shopify/Order/42", note: variables.input.note } } };
  };
  const result = await appendVerifiedVoiceOrderNote(db, input, args, shopify);
  assert.equal(result.saved, true);
  assert.equal(result.location, "shopify");
  assert.equal(queries.length, 2);
  assert.match(queries[1].variables.input.note, /^À préparer\n\[AlloClient-[a-f0-9]{12}\] Livrer à la réception$/);
  assert.ok(checks.some((c) => c[0] === "stores" && c[1] === "access_write" && c[2] === true));
  assert.ok(checks.some((c) => c[0] === "voice_orders" && c[1] === "identity_hash" && c[2] === identity_hash));
});

test("Shopify : identité différente, aucune mutation", async () => {
  const { db } = dbFixture();
  let writes = 0;
  const shopify = async (_store, query) => {
    if (query.startsWith("mutation")) writes++;
    return { orders: { nodes: [{ id: "gid://shopify/Order/42", name: "#1042", email: "stranger@example.com", note: "" }] } };
  };
  const result = await appendVerifiedVoiceOrderNote(db, input, args, shopify);
  assert.equal(result.saved, false);
  assert.equal(writes, 0);
});

test("Shopify : rejeu de la même note détecté par identifiant stable", async () => {
  const { db } = dbFixture();
  let current = "";
  let writes = 0;
  const shopify = async (_store, query, variables) => {
    if (query.startsWith("query("))
      return { orders: { nodes: [{ id: "gid://shopify/Order/42", name: "#1042", email, note: current }] } };
    writes++;
    current = variables.input.note;
    return { orderUpdate: { userErrors: [], order: { id: "gid://shopify/Order/42", note: current } } };
  };
  assert.equal((await appendVerifiedVoiceOrderNote(db, input, args, shopify)).saved, true);
  const duplicate = await appendVerifiedVoiceOrderNote(db, input, args, shopify);
  assert.equal(duplicate.duplicate, true);
  assert.equal(writes, 1);
});

test("WooCommerce : ne poste qu'une note interne après vérification de l'e-mail", async () => {
  const { db } = dbFixture({ platform: "woocommerce" });
  const original = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url, init });
    if (init?.method === "POST") return Response.json({ id: 123, customer_note: false });
    return Response.json([{ id: 42, number: "1042", billing: { email } }]);
  };
  try {
    const result = await appendVerifiedVoiceOrderNote(db, input, args, async () => { throw Error("should not use Shopify"); });
    assert.equal(result.saved, true);
    assert.equal(requests.length, 2);
    assert.match(requests[1].url, /\/orders\/42\/notes$/);
    assert.equal(JSON.parse(requests[1].init.body).customer_note, false);
    assert.ok(requests[1].init.headers.Authorization.startsWith("Basic "));
    assert.equal(requests[1].url.includes("consumer_secret"), false);
  } finally { globalThis.fetch = original; }
});

test("PrestaShop : ne fait pas croire que la note a été ajoutée", async () => {
  const { db } = dbFixture({ platform: "prestashop" });
  const result = await appendVerifiedVoiceOrderNote(db, input, args, async () => { throw Error("unexpected"); });
  assert.equal(result.saved, false);
});
