import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("dashboard non validé : aucune vue opérationnelle et pas de menus payants", () => {
  const source = read("../src/routes/dashboard.tsx");
  assert.match(source, /if \(!access\.data\.standardEnabled\) return <QuotePendingDashboard/);
  assert.match(source, /Vérification de votre dossier/);
  assert.match(source, /Voir ou modifier ma demande/);
  assert.match(source, /Accès réservé|espace est réservé/i);
  assert.ok(source.indexOf("if (!access.data.standardEnabled)") < source.indexOf("  return (\n    <div className=\"min-h-screen bg-secondary\/30 lg:flex\""));
});

test("activation : un devis accepté, un ancien contrat et le superadmin conservent l'accès", () => {
  const source = read("../src/lib/customer-access.server.ts");
  assert.match(source, /quote\.data\?\.status === "accepted"/);
  assert.match(source, /\["active", "trialing", "past_due"\]/);
  assert.match(source, /is_superadmin/);
  assert.match(source, /throw new Error\("Impossible de vérifier les droits d'accès/);
});

test("accès serveur : contacts, appels, téléphonie, tests, magasins verrouillés", () => {
  const paths = [
    "calls", "call-center", "telephony", "stores", "store-sync", "gateway",
    "ai", "call-report-mail", "voice-resources"
  ];
  for (const filename of paths) {
    const source = read("../src/lib/" + filename + ".functions.ts");
    assert.match(source, /\.middleware\(\[requireApprovedStandard\]\)/, filename);
    assert.doesNotMatch(source, /\.middleware\(\[requireSupabaseAuth\]\)/, filename);
  }
});

test("Prospection : pas de CRM ou d'appels sans devis accepté", () => {
  const source = read("../src/routes/prospection.tsx");
  assert.match(source, /if \(!access\.data\.prospectionEnabled\)/);
  assert.match(source, /<BillingPanel workspace=\{workspaceState\.workspace\}/);
  const backend = read("../src/lib/prospection.functions.ts");
  assert.match(backend, /requireApprovedProspection/);
  const sourceSkills = read("../src/lib/voice-skills.functions.ts");
  assert.match(sourceSkills, /requireApprovedProspection/);
});

test("la demande de devis et les tickets support restent disponibles avant approbation", () => {
  for (const file of ["quote.functions.ts", "support.functions.ts", "onboarding.functions.ts"]) {
    assert.match(read("../src/lib/" + file), /requireSupabaseAuth/);
  }
});

test("les anciennes souscriptions Stripe ne permettent pas de contourner le devis", () => {
  const standard = read("../src/lib/billing.functions.ts");
  const prospecting = read("../src/lib/prospection-billing.functions.ts");
  assert.match(standard, /ENABLE_LEGACY_NEW_CHECKOUT/);
  assert.match(standard, /uniquement sur devis personnalisé validé/);
  assert.match(prospecting, /ENABLE_LEGACY_NEW_CHECKOUT/);
  assert.match(prospecting, /demandez un devis personnalisé/);
});
