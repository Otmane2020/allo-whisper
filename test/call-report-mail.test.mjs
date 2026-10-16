import test from "node:test";
import assert from "node:assert/strict";
import {
  parisParts, priorParisDay, isDailyDue, isOnParisDay,
  maskedCaller, makeReportMailRow, renderCallMail, renderDailyMail,
} from "../src/lib/call-report-mail.ts";

const base = {
  call_sid: "call-123",
  from_number: "+33612345678",
  direction: "inbound",
  started_at: "2026-10-15T10:00:00Z",
  duration_seconds: 92,
  status: "termine",
  summary: "Demande : suivi de commande. Action réalisée.",
};

test("Paris : dates et horaires cohérents y compris pendant le changement d'heure", () => {
  assert.equal(parisParts(new Date("2026-10-16T07:15:00Z")).hour, 9);
  assert.equal(priorParisDay(new Date("2026-10-16T07:15:00Z")), "2026-10-15");
  assert.equal(isDailyDue(8, new Date("2026-10-16T05:59:00Z")), false);
  assert.equal(isDailyDue(8, new Date("2026-10-16T06:00:00Z")), true);
  assert.equal(isOnParisDay("2026-10-24T23:30:00Z", "2026-10-25"), true);
  assert.equal(priorParisDay(new Date("2026-10-26T08:15:00Z")), "2026-10-25");
});

test("Le mail par appel reflète les actions vérifiées, échecs et tâches de suivi", () => {
  const report = makeReportMailRow(base, {
    request: "Suivi commande 123",
    tools: [{ name: "get_order_status", success: true }, { name: "add_order_note", success: true },
      { name: "create_callback_request", success: false }],
    tool_failures: 1,
    callback_created: false,
  });
  assert.equal(report.report.needsAttention, true);
  assert.ok(report.report.actionsDone.includes("Note interne ajoutée à la commande"));
  const email = renderCallMail(report);
  assert.match(email.subject, /compte rendu/i);
  assert.match(email.html, /Note interne ajoutée/);
  assert.match(email.html, /Vérifier les actions en échec/);
  assert.match(email.html, /journal|Voir l’appel/);
  assert.equal(email.html.includes("+33612345678"), false);
  assert.equal(email.html.includes("•••• 5678"), true);
  assert.equal(email.html.includes("transcription intégrale"), true);
});

test("Le HTML de la demande est échappé, sans injection de contenu actif", () => {
  const report = makeReportMailRow(base, {
    request: '<script>alert("x")</script><img src=x onerror=alert(1)>',
    tools: [],
  });
  const email = renderCallMail(report);
  assert.doesNotMatch(email.html, /<script>|<img src=x/);
  assert.match(email.html, /&lt;script&gt;/);
});

test("Compte rendu sans événement réel = partiel, sans actions inventées", () => {
  const report = makeReportMailRow(base, null);
  assert.equal(report.report.availability, "partial");
  assert.equal(report.report.actionsDone.length, 0);
  assert.match(renderCallMail(report).html, /Compte rendu partiel/);
});

test("Digest quotidien : tableau synthétique et indicateur d'actions prioritaires", () => {
  const normal = makeReportMailRow(base, { request: "Horaire boutique", tools: [{ name: "search_pages", success: true }] });
  const urgent = makeReportMailRow({ ...base, call_sid: "call-456" }, {
    request: "Client demande un rappel",
    callback_created: true,
    tools: [{ name: "create_callback_request", success: true }],
  });
  const email = renderDailyMail("2026-10-15", [normal, urgent]);
  assert.match(email.subject, /2 appel/);
  assert.match(email.html, /Tableau quotidien/);
  assert.match(email.html, /<strong>1<\/strong> à traiter/);
  assert.equal((email.html.match(/Voir l’appel/g) || []).length, 2);
});

test("Option sans appel : tableau vide propre et aucune fausse action", () => {
  const email = renderDailyMail("2026-10-15", []);
  assert.match(email.subject, /0 appel/);
  assert.match(email.html, /Aucun appel enregistré/);
  assert.equal(maskedCaller(null), "Non indiqué");
});

test("La route et le gateway isolent les notifications par authentification", async () => {
  const { readFileSync } = await import("node:fs");
  const endpoint = readFileSync(new URL("../src/routes/api/public/telephony/report-mails.ts", import.meta.url), "utf8");
  const event = readFileSync(new URL("../src/routes/api/public/voice-events.ts", import.meta.url), "utf8");
  const gateway = readFileSync(new URL("../voice-gateway/src/index.js", import.meta.url), "utf8");
  assert.match(endpoint, /validGatewaySecret/);
  assert.match(endpoint, /status: 401/);
  assert.match(event, /event.call_purpose === "standard"/);
  assert.match(event, /enqueueCallReportMail/);
  assert.match(gateway, /pollCallReportMails/);
  assert.match(gateway, /AbortSignal.timeout\(45000\)/);
});
