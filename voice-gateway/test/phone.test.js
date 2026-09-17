import assert from "node:assert/strict";
import { test } from "node:test";

import { last9, normalizePhone } from "../src/phone.js";

test("normalizePhone convertit 07XXXXXXXX en +337XXXXXXXX", () => {
  assert.equal(normalizePhone("0759703778"), "+33759703778");
});

test("normalizePhone convertit 00337XXXXXXXX", () => {
  assert.equal(normalizePhone("0033759703778"), "+33759703778");
});

test("normalizePhone conserve +337XXXXXXXX", () => {
  assert.equal(normalizePhone("+33759703778"), "+33759703778");
});

test("normalizePhone ignore les espaces et tirets", () => {
  assert.equal(normalizePhone("07 59 70-37-78"), "+33759703778");
});

test("last9 extrait les 9 derniers chiffres", () => {
  assert.equal(last9("+33759703778"), "759703778");
  assert.equal(last9("0759703778"), "759703778");
  assert.equal(last9("0033759703778"), "759703778");
});
