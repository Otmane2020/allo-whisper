import assert from "node:assert/strict";
import { test } from "node:test";
import { executeVoiceTool, SALES_BUSINESS_SENTINEL } from "../src/tools.js";

const cfg = { alloClientUrl: "https://alloclient.test", gatewaySecret: "secret" };

test("le gateway transmet le contexte commercial complet et le sentinel", async () => {
  const originalFetch = globalThis.fetch;
  let payload;
  globalThis.fetch = async (_url, init) => {
    payload = JSON.parse(init.body);
    return { ok: true, json: async () => ({ result: { success: true } }) };
  };
  try {
    const result = await executeVoiceTool(
      cfg,
      { businessId: null, callId: "call-1", prospectId: "11111111-1111-4111-8111-111111111111", callPurpose: "cold_prospecting" },
      "add_prospect_note",
      { note: "Rappeler jeudi" },
    );
    assert.equal(result.success, true);
    assert.deepEqual(payload, {
      business_id: SALES_BUSINESS_SENTINEL,
      call_id: "call-1",
      prospect_id: "11111111-1111-4111-8111-111111111111",
      call_purpose: "cold_prospecting",
      tool: "add_prospect_note",
      arguments: { note: "Rappeler jeudi" },
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("un outil Standard est bloqué en Landing avant toute requête", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
  };
  try {
    const result = await executeVoiceTool(
      cfg,
      { businessId: null, callId: "call-2", callPurpose: "public_prospecting" },
      "get_order_status",
      { order_number: "1", identity: "x" },
    );
    assert.match(result.error, /contexte/);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("le CRM cold exige un prospectId", async () => {
  const result = await executeVoiceTool(
    cfg,
    { businessId: null, callId: "call-3", callPurpose: "cold_prospecting" },
    "mark_do_not_contact",
    {},
  );
  assert.match(result.error, /Prospect/);
});
