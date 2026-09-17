import assert from "node:assert/strict";
import { test } from "node:test";

import { redact } from "../src/logger.js";

test("redact masque chaque secret présent dans l'environnement", () => {
  process.env.OVH_SIP_PASSWORD = "sip-secret-123";
  process.env.DEEPGRAM_API_KEY = "dg-secret-456";
  const out = redact("échec avec sip-secret-123 et dg-secret-456");
  assert.equal(out, "échec avec *** et ***");
  assert.ok(!out.includes("sip-secret-123"));
  assert.ok(!out.includes("dg-secret-456"));
  delete process.env.OVH_SIP_PASSWORD;
  delete process.env.DEEPGRAM_API_KEY;
});

test("redact laisse passer un message sans secret", () => {
  assert.equal(redact("appel terminé"), "appel terminé");
});
