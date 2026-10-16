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
      "update_prospect_status",
      { outcome: "not_interested" },
    );
    assert.equal(result.success, true);
    assert.deepEqual(payload, {
      business_id: SALES_BUSINESS_SENTINEL,
      call_id: "call-1",
      prospect_id: "11111111-1111-4111-8111-111111111111",
      call_purpose: "cold_prospecting",
      tool: "update_prospect_status",
      arguments: { outcome: "not_interested" },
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


test("le Standard injecte le numéro appelant dans rappel et rendez-vous sans le redemander", async () => {
  const originalFetch = globalThis.fetch;
  const payloads = [];
  globalThis.fetch = async (_url, init) => {
    payloads.push(JSON.parse(init.body));
    return { ok: true, json: async () => ({ result: { success: true } }) };
  };
  try {
    await executeVoiceTool(
      cfg,
      { businessId: "business-test", callId: "call-4", contactNumber: "CALLER_PHONE", callPurpose: "standard" },
      "create_callback_request",
      { name: "Sophie", reason: "Suivi dossier" },
    );
    await executeVoiceTool(
      cfg,
      { businessId: "business-test", callId: "call-5", contactNumber: "CALLER_PHONE", callPurpose: "standard" },
      "create_customer_appointment",
      { name: "Sophie", preferred_date: "2026-09-24T10:00:00+02:00", reason: "Rendez-vous" },
    );
    assert.equal(payloads[0].arguments.phone, "CALLER_PHONE");
    assert.equal(payloads[1].arguments.phone, "CALLER_PHONE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("un numéro alternatif donné explicitement n'est jamais écrasé", async () => {
  const originalFetch = globalThis.fetch;
  let payload;
  globalThis.fetch = async (_url, init) => {
    payload = JSON.parse(init.body);
    return { ok: true, json: async () => ({ result: { success: true } }) };
  };
  try {
    await executeVoiceTool(
      cfg,
      { businessId: "business-test", callId: "call-6", contactNumber: "CALLER_PHONE", callPurpose: "standard" },
      "create_callback_request",
      { name: "Sophie", phone: "ALT_PHONE", reason: "Rappeler sur mon autre numéro" },
    );
    assert.equal(payload.arguments.phone, "ALT_PHONE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("le Standard signale missing_phone sans appeler l'API distante", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return { ok: true, json: async () => ({ result: { success: true } }) };
  };
  try {
    const callback = await executeVoiceTool(
      cfg,
      { businessId: "business-test", callId: "call-hidden-1", contactNumber: null, callPurpose: "standard" },
      "create_callback_request",
      { name: "Sophie", reason: "Suivi dossier" },
    );
    const appointment = await executeVoiceTool(
      cfg,
      { businessId: "business-test", callId: "call-hidden-2", contactNumber: null, callPurpose: "standard" },
      "create_customer_appointment",
      { name: "Sophie", preferred_date: "2026-09-24T10:00:00+02:00", reason: "Rendez-vous" },
    );
    assert.equal(callback.missing_phone, true);
    assert.equal(appointment.missing_phone, true);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("la prise de note CRM cold reste interdite dans le parcours Landing", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; };
  try {
    const result = await executeVoiceTool(
      cfg,
      { businessId: null, callId: "call-note", callPurpose: "public_prospecting" },
      "add_prospect_note",
      { note: "inutile" },
    );
    assert.match(result.error, /indisponible/);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Olivia peut sauvegarder une note CRM sur un prospect identifié", async () => {
  const originalFetch = globalThis.fetch;
  let payload;
  globalThis.fetch = async (_url, init) => {
    payload = JSON.parse(init.body);
    return { ok: true, json: async () => ({ result: { success: true } }) };
  };
  try {
    const saved = await executeVoiceTool(
      cfg,
      { callId: "call-olivia", prospectId: "11111111-1111-4111-8111-111111111111", callPurpose: "cold_prospecting" },
      "add_prospect_note",
      { note: "Intérêt confirmé : veut traiter les demandes de rendez-vous." },
    );
    assert.equal(saved.success, true);
    assert.equal(payload.tool, "add_prospect_note");
    assert.equal(payload.prospect_id, "11111111-1111-4111-8111-111111111111");
    assert.match(payload.arguments.note, /rendez-vous/);
    const publicResult = await executeVoiceTool(
      cfg, { callId: "call-public", callPurpose: "public_prospecting" },
      "add_prospect_note", { note: "Interdit" },
    );
    assert.match(publicResult.error, /indisponible/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("une adresse e-mail explicitement inconnue n'est jamais remplacée par celle de la fiche", async () => {
  const originalFetch = globalThis.fetch;
  const payloads = [];
  globalThis.fetch = async (_url, init) => {
    payloads.push(JSON.parse(init.body));
    return { ok: true, json: async () => ({ result: { success: true, confirmed: false } }) };
  };
  try {
    const context = {
      callId: "call-email",
      prospectId: "11111111-1111-4111-8111-111111111111",
      callPurpose: "cold_prospecting",
      contactEmail: "ancienne-adresse@example.fr",
      contactNumber: "+33612345678",
    };
    await executeVoiceTool(cfg, context, "request_sales_demo", {
      email: "", preferred_date: "2026-10-19T10:00:00+02:00",
    });
    assert.equal(payloads[0].arguments.email, "");
    assert.equal(payloads[0].arguments.phone, context.contactNumber);
    await executeVoiceTool(cfg, context, "request_sales_demo", {
      preferred_date: "2026-10-19T10:30:00+02:00",
    });
    assert.equal(payloads[1].arguments.email, context.contactEmail);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("note de commande : seul le Standard peut appeler le backend après confirmation", async () => {
  const oldFetch = globalThis.fetch;
  const posted = [];
  globalThis.fetch = async (_url, init) => {
    posted.push(JSON.parse(init.body));
    return { ok: true, json: async () => ({ result: { success: true, saved: true } }) };
  };
  try {
    const verified = await executeVoiceTool(
      cfg,
      { businessId: "business-1", callId: "call-42", callPurpose: "standard" },
      "add_order_note",
      { order_number: "#1042", identity: "client@example.com", note: "Merci de rappeler", confirmed: true },
    );
    assert.equal(verified.saved, true);
    assert.equal(posted[0].tool, "add_order_note");
    assert.equal(posted[0].arguments.confirmed, true);
    assert.equal(posted[0].arguments.identity, "client@example.com");
    for (const purpose of ["cold_prospecting", "public_prospecting"]) {
      const blocked = await executeVoiceTool(cfg,
        { businessId: null, callId: "call-42", prospectId: "11111111-1111-4111-8111-111111111111", callPurpose: purpose },
        "add_order_note", { order_number: "#1042", identity: "client@example.com", note: "Interdit", confirmed: true },
      );
      assert.match(blocked.error, /indisponible/);
    }
    assert.equal(posted.length, 1);
  } finally { globalThis.fetch = oldFetch; }
});
