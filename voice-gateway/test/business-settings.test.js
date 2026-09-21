import assert from "node:assert/strict";
import { test } from "node:test";
import { isBusinessOpen } from "../src/hours.js";
import { buildAgentSettings } from "../src/agent-settings.js";
import { CallSession } from "../src/call.js";
import { DeepgramAgentSession } from "../src/deepgram.js";
test("horaires en Europe/Paris et bornes de fermeture", () => {
  const hours = [{ day: "Lun", open: true, from: "09:00", to: "18:00" }];
  assert.equal(isBusinessOpen(hours, new Date("2026-09-21T07:00:00Z")), true);
  assert.equal(isBusinessOpen(hours, new Date("2026-09-21T16:00:00Z")), false);
  assert.equal(isBusinessOpen([], new Date()), null);
});
test("plage nocturne suit le jour précédent, pas la prochaine nuit", () => {
  const hours = [
    { day: "Lun", open: true, from: "22:00", to: "02:00" },
    { day: "Mar", open: false, from: "09:00", to: "18:00" },
  ];
  assert.equal(isBusinessOpen(hours, new Date("2026-09-21T23:00:00Z")), true);
  assert.equal(isBusinessOpen(hours, new Date("2026-09-20T23:00:00Z")), false);
});
test("FAQ et règles configurées arrivent au prompt, sans promesse d'outil absent", () => {
  const s = buildAgentSettings({
    agent_settings: {
      knowledge: [{ question: "Livraison ?", answer: "En cinq jours" }],
      transfers: [{ number: "+33600000001" }],
    },
  });
  assert.match(s.agent.think.prompt, /En cinq jours/);
  assert.match(s.agent.think.prompt, /résultats des tools exclusivement/);
  assert.match(s.agent.think.prompt, /vérification d'identité/);
  assert.match(s.agent.think.prompt, /33600000001/);
});
test("transfert refuse un numéro demandé hors liste autorisée", async () => {
  let message;
  const session = new CallSession({
    ari: {
      originateTransfer() {
        throw Error("ne doit pas composer");
      },
    },
    cfg: {},
    rtp: {},
    channel: { id: "test" },
    calledNumber: "test",
    state: {},
  });
  session.config = { transfer_number: "+33600000001" };
  session.dg = {
    sendFunctionResponse: (_, value) => {
      message = value;
    },
  };
  await session.transferToHuman("tool", JSON.stringify({ number: "+33600000002" }));
  assert.match(message, /Aucun numéro/);
});

test("les outils Deepgram attendent l'enregistrement de l'appel et décodent leurs arguments", async () => {
  let registered = false,
    response;
  const session = new CallSession({
    ari: {},
    cfg: { alloClientUrl: "https://test.invalid", gatewaySecret: "test-only-secret" },
    rtp: {},
    channel: { id: "test-call" },
    calledNumber: "test",
    state: {},
  });
  session.businessId = "test-business";
  session.events = Promise.resolve().then(() => {
    registered = true;
  });
  session.dg = {
    sendFunctionResponse: (id, value) => {
      response = { id, value: JSON.parse(value) };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    assert.equal(registered, true);
    const payload = JSON.parse(init.body);
    assert.deepEqual(payload.arguments, { query: "livraison" });
    assert.equal(payload.call_purpose, "standard");
    assert.equal(payload.tool, "search_pages");
    return {
      ok: true,
      json: async () => ({ result: [{ title: "Livraison", content: "Sur demande" }] }),
    };
  };
  try {
    await session.runBusinessTool("search_pages", "function-1", '{"query":"livraison"}');
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(response.id, "function-1");
  assert.equal(response.value[0].title, "Livraison");
});
test("débordement : si le conseiller décroche, l'IA ne démarre pas", async () => {
  const originalFetch = globalThis.fetch,
    originalConnect = DeepgramAgentSession.prototype.connect;
  let session,
    aiStarted = false;
  globalThis.fetch = async (url) => ({
    ok: true,
    status: 200,
    json: async () =>
      String(url).includes("lookup")
        ? { businessId: "test" }
        : {
            config: {
              answer_mode: "overflow",
              fallback_number: "+33600000001",
              overflow_seconds: 1,
            },
          },
  });
  DeepgramAgentSession.prototype.connect = async () => {
    aiStarted = true;
  };
  const ari = {
    createBridge: async () => ({ id: "b" }),
    addToBridge: async () => {},
    externalMedia: async () => ({ id: "rtp" }),
    request: async () => ({ value: "10000" }),
    answer: async () => {},
    hangup: async () => {},
    originateTransfer: async () => {
      await session.onTransferAnswered("human");
      return { id: "human" };
    },
  };
  const rtp = { reset() {}, pauseOutput() {}, setRemote() {} };
  try {
    session = new CallSession({
      ari,
      rtp,
      cfg: { alloClientUrl: "http://test", rtp: { host: "127.0.0.1", port: 12000 } },
      channel: { id: "test" },
      calledNumber: "test",
      state: { activeCalls: 0 },
    });
    await session.start();
    assert.equal(session.transferred, true);
    assert.equal(aiStarted, false);
  } finally {
    globalThis.fetch = originalFetch;
    DeepgramAgentSession.prototype.connect = originalConnect;
  }
});
