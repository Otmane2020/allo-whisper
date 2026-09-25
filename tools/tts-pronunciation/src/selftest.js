import assert from "node:assert/strict";
import { applyRules, compileRules } from "./fixes.js";
import { normalize, wer } from "./tester.js";

const rules = compileRules([
  { find: "Allô Client", replace: "Allô Clian" },
  { find: "IA", replace: "intelligence artificielle" },
]);

assert.equal(applyRules("Bonjour Allô Client.", rules), "Bonjour Allô Clian.");
assert.equal(applyRules("L'IA répond.", rules), "L'intelligence artificielle répond.");
assert.equal(normalize("Vends-le !"), "vends le");
assert.equal(wer("bonjour à vous", "bonjour à vous"), 0);
console.log("selftest OK");
