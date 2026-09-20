import assert from "node:assert/strict";
import { test } from "node:test";

import { resolveBusinessId } from "../src/business.js";

const cfg = { ovhSipUsername: "0033185099115" };

test("retente l'identification après un échec puis met en cache le résultat", async () => {
  const state = {};
  let calls = 0;
  const lookup = async () => {
    calls += 1;
    if (calls === 1) throw new Error("AlloClient injoignable");
    return "business-1";
  };
  assert.equal(await resolveBusinessId({ cfg, state, lookup, log: () => {} }), null);
  assert.equal(await resolveBusinessId({ cfg, state, lookup, log: () => {} }), "business-1");
  assert.equal(await resolveBusinessId({ cfg, state, lookup, log: () => {} }), "business-1");
  assert.equal(calls, 2);
});

test("numéro non rattaché : aucun identifiant mémorisé, nouvelle tentative possible", async () => {
  const state = {};
  const messages = [];
  const lookup = async () => null;
  assert.equal(
    await resolveBusinessId({ cfg, state, lookup, log: (m) => messages.push(m) }),
    null,
  );
  assert.equal(state.businessId, undefined);
  assert.equal(messages.length, 1);
});
