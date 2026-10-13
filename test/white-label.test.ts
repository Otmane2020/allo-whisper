import { test } from "bun:test";
import assert from "node:assert/strict";
import { whiteLabelText, WhiteLabelStream } from "../src/lib/white-label";

test("customer copy masks provider names and links without changing prices", () => {
  const text = whiteLabelText("OVH / ovhcloud : 19,99 €. https://www.ovhcloud.com/fr/phone/voip/");
  assert.doesNotMatch(text, /ovh/i);
  assert.match(text, /19,99/);
  assert.match(text, /https:\/\/alloclient.fr\/cgv/);
});

test("streaming masks names and URLs split across tokens and preserves text", () => {
  const stream = new WhiteLabelStream();
  const result = ["Ligne O", "V", "H à 19,99 €. https://www.ov", "hcloud.com/fr/phone", "/voip/", "\nFin"].map((part) => stream.push(part)).join("") + stream.flush();
  assert.equal(result, "Ligne AlloClient à 19,99 €. https://alloclient.fr/cgv\nFin");
});