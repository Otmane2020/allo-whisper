import assert from "node:assert/strict";
import { test } from "node:test";

import { dialTargets } from "../src/ari.js";

test("numéro français : format national essayé en premier", () => {
  assert.deepEqual(dialTargets("+33759703778"), [
    "0759703778",
    "0033759703778",
    "+33759703778",
  ]);
});

test("numéro étranger : formats 00 puis +", () => {
  assert.deepEqual(dialTargets("+4915888620339"), ["004915888620339", "+4915888620339"]);
});

test("numéro déjà national : aucun doublon", () => {
  assert.deepEqual(dialTargets("0759703778"), ["0759703778"]);
});
