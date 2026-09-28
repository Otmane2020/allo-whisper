import assert from "node:assert/strict";
import test from "node:test";

import { classifyOutboundHangup, monitorStatusFromOutcome } from "../src/outbound-status.js";

test("classe les causes téléphoniques sortantes", () => {
  assert.equal(classifyOutboundHangup(17, "User busy").dbStatus, "occupe");
  assert.equal(classifyOutboundHangup(20, "Subscriber absent").dbStatus, "telephone_eteint");
  assert.equal(classifyOutboundHangup(18, "No user responding").dbStatus, "injoignable");
  assert.equal(classifyOutboundHangup(19, "No answer").dbStatus, "sans_reponse");
  assert.equal(classifyOutboundHangup(21, "Call rejected").dbStatus, "refuse");
  assert.equal(classifyOutboundHangup(28, "Invalid number format").dbStatus, "echec");
});

test("mappe les issues gateway vers les statuts de monitoring", () => {
  assert.equal(monitorStatusFromOutcome("voicemail"), "voicemail");
  assert.equal(monitorStatusFromOutcome("phone_off"), "phone_off");
  assert.equal(monitorStatusFromOutcome("unreachable"), "unreachable");
  assert.equal(monitorStatusFromOutcome("busy"), "busy");
  assert.equal(monitorStatusFromOutcome("rejected"), "rejected");
  assert.equal(monitorStatusFromOutcome("no_answer"), "no_answer");
  assert.equal(monitorStatusFromOutcome("transferred"), "transferred");
  assert.equal(monitorStatusFromOutcome("answered"), "answered");
});
