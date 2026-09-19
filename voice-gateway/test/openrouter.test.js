import { test } from "node:test";
import assert from "node:assert/strict";
import { complete, LOCAL_REPLY, vocalText } from "../src/openrouter.js";
const cfg = {
  openrouterApiKey: "test-not-a-key",
  openrouterPrimaryModel: "primary",
  openrouterFallbackModel: "fallback",
  openrouterTimeoutMs: 100,
};
test("quota du primaire entraîne le fallback", async () => {
  const seen = [];
  const reply = await complete(
    cfg,
    [{ role: "user", content: "Bonjour" }],
    [],
    null,
    async (_url, options) => {
      seen.push(JSON.parse(options.body));
      return seen.length === 1
        ? { ok: false, status: 429 }
        : { ok: true, json: async () => ({ choices: [{ message: { content: "Bonjour." } }] }) };
    },
  );
  assert.deepEqual(
    seen.map((x) => x.model),
    ["primary", "fallback"],
  );
  assert.equal(reply.content, "Bonjour.");
  assert.equal(seen[0].reasoning.enabled, false);
});
test("deux erreurs retournent la réponse locale sans exposer les réponses HTTP", async () => {
  const result = await complete(cfg, [], [], null, async () => ({ ok: false, status: 503 }));
  assert.equal(result.content, LOCAL_REPLY);
});
test("timeout strict et fallback", async () => {
  const timeoutCfg = { ...cfg, openrouterTimeoutMs: 300 };
  let attempts = 0;
  const hold = setTimeout(() => {}, 300);
  try {
    const started = Date.now();
    const result = await complete(timeoutCfg, [], [], null, async (_url, options) => {
      if (++attempts === 1)
        return new Promise((_, reject) =>
          options.signal.addEventListener("abort", () => reject(new Error("timeout")), {
            once: true,
          }),
        );
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: "Réponse de secours." } }] }),
      };
    });
    assert.equal(result.content, "Réponse de secours.");
    assert.ok(Date.now() - started < 700);
  } finally {
    clearTimeout(hold);
  }
});
test("barge-in annule le LLM sans démarrer de fallback", async () => {
  const controller = new AbortController();
  controller.abort(new Error("Interruption"));
  await assert.rejects(complete(cfg, [], [], controller.signal), /Interruption/);
});
test("raisonnement non prononcé et réponses courtes", () => {
  assert.equal(
    vocalText("<think>secret interne</think>Bonjour. Une question. Merci. Quatrième phrase."),
    "Bonjour. Une question. Merci.",
  );
  assert.equal(vocalText("<think>raisonnement non terminé"), LOCAL_REPLY);
  assert.match(vocalText("Le prix est 15.90 euros. Livraison inconnue."), /15\.90/);
  assert.equal(vocalText("Bonjour. À bientôt. Écoutez. Encore."), "Bonjour. À bientôt. Écoutez.");
});
