import { test } from "node:test";
import assert from "node:assert/strict";
import { CascadeSession } from "../src/cascade.js";
import { buildAgentSettings } from "../src/agent-settings.js";
function fixture(executeTool = async () => []) {
  return new CascadeSession({ cfg: {}, settings: buildAgentSettings({}), executeTool });
}
test("partiels, segments finaux et UtteranceEnd ne créent pas de double réponse", () => {
  const s = fixture(),
    texts = [];
  s.respond = async (text) => texts.push(text);
  s.transcript({
    type: "Results",
    is_final: false,
    channel: { alternatives: [{ transcript: "Bon" }] },
  });
  s.transcript({
    type: "Results",
    is_final: true,
    speech_final: false,
    channel: { alternatives: [{ transcript: "Bonjour" }] },
  });
  s.transcript({
    type: "Results",
    is_final: true,
    speech_final: true,
    channel: { alternatives: [{ transcript: "madame" }] },
  });
  s.transcript({ type: "UtteranceEnd" });
  assert.deepEqual(texts, ["Bonjour madame"]);
});
test("interruption invalide l'audio et les actions en attente", () => {
  const s = fixture();
  let cleared = 0,
    terminated = 0;
  s.controller = new AbortController();
  s.tts = {
    terminate() {
      terminated++;
    },
  };
  s.pendingAction = { name: "end_call" };
  s.on("speechStarted", () => cleared++);
  s.interrupt();
  assert.equal(s.controller.signal.aborted, true);
  assert.equal(terminated, 1);
  assert.equal(cleared, 1);
  assert.equal(s.pendingAction, null);
});
test("catalogue consulté avant le LLM et seulement trois candidats", async () => {
  const order = [];
  const s = fixture(async (name, args) => {
    order.push(name);
    if (name === "search_catalog") assert.equal(args.limit, 3);
    else assert.equal(name, "search_pages");
    return [];
  });
  s.cfg = {
    openrouterApiKey: "test-not-key",
    openrouterPrimaryModel: "primary",
    openrouterFallbackModel: "fallback",
  };
  s.fetcher = async () => {
    order.push("llm");
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "Aucun produit disponible." } }] }),
    };
  };
  s.speak = async () => {};
  await s.respond("Un meuble");
  assert.deepEqual(order, ["search_catalog", "search_pages", "llm"]);
});
test("fermeture idempotente annule les opérations", () => {
  const s = fixture();
  let closed = 0;
  s.stt = {
    close() {
      closed++;
    },
  };
  s.close();
  s.close();
  assert.equal(closed, 1);
});
