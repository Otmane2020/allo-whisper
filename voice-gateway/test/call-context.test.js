import assert from "node:assert/strict";
import test from "node:test";
import { buildInboundAppArgs, parseInboundAppArgs } from "../src/call-context.js";

test("cold : conserve le prospectId sans fabriquer de businessId", () => {
  const args = buildInboundAppArgs({
    calledNumber: "+33185099115",
    callPurpose: "cold_prospecting",
    businessId: null,
    prospectId: "11111111-1111-4111-8111-111111111111",
  });

  assert.equal(
    args,
    "inbound,+33185099115,cold_prospecting,_,11111111-1111-4111-8111-111111111111,,,,",
  );
  assert.deepEqual(parseInboundAppArgs(args.split(",")), {
    scenario: "inbound",
    calledNumber: "+33185099115",
    callPurpose: "cold_prospecting",
    businessId: null,
    prospectId: "11111111-1111-4111-8111-111111111111",
    contactNumber: null,
    callbackJobId: null,
    leadName: null,
    leadActivity: null,
  });
});

test("standard : conserve le businessId et n'ajoute aucun prospect", () => {
  const args = buildInboundAppArgs({
    calledNumber: "+33185099115",
    callPurpose: "standard",
    businessId: "22222222-2222-4222-8222-222222222222",
  });

  assert.deepEqual(parseInboundAppArgs(args.split(",")), {
    scenario: "inbound",
    calledNumber: "+33185099115",
    callPurpose: "standard",
    businessId: "22222222-2222-4222-8222-222222222222",
    prospectId: null,
    contactNumber: null,
    callbackJobId: null,
    leadName: null,
    leadActivity: null,
  });
});

test("le contexte entrant absent retombe explicitement sur standard", () => {
  assert.deepEqual(parseInboundAppArgs(["inbound", "+33185099115"]), {
    scenario: "inbound",
    calledNumber: "+33185099115",
    callPurpose: "standard",
    businessId: null,
    prospectId: null,
    contactNumber: null,
    callbackJobId: null,
    leadName: null,
    leadActivity: null,
  });
});


test("le rappel landing conserve son callbackJobId jusqu'à la session réelle", () => {
  const args = buildInboundAppArgs({
    calledNumber: "+33185099115",
    callPurpose: "public_prospecting",
    businessId: "22222222-2222-4222-8222-222222222222",
    contactNumber: "+33612345678",
    callbackJobId: "callback:11111111-1111-4111-8111-111111111111",
  });

  assert.equal(
    args,
    "inbound,+33185099115,public_prospecting,22222222-2222-4222-8222-222222222222,,+33612345678,callback:11111111-1111-4111-8111-111111111111,,",
  );
  assert.equal(
    parseInboundAppArgs(args.split(",")).callbackJobId,
    "callback:11111111-1111-4111-8111-111111111111",
  );
});


test("le contexte Landing transporte prénom et activité sans casser les virgules", () => {
  const args = buildInboundAppArgs({
    calledNumber: "+33185099115",
    callPurpose: "public_prospecting",
    businessId: "22222222-2222-4222-8222-222222222222",
    contactNumber: "+33612345678",
    callbackJobId: "callback:11111111-1111-4111-8111-111111111111",
    leadName: "Jean-Pierre",
    leadActivity: "Restaurant, traiteur",
  });

  const parsed = parseInboundAppArgs(args.split(","));
  assert.equal(parsed.leadName, "Jean-Pierre");
  assert.equal(parsed.leadActivity, "Restaurant, traiteur");
  assert.match(args, /Jean-Pierre/);
  assert.match(args, /Restaurant%2C%20traiteur/);
});
