import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fetchSalesContext, salesContextUrl } from "../src/alloclient.js";
import { buildAgentSettings, PUBLIC_PROSPECTING_PROMPT, COLD_PROSPECTING_PROMPT, STANDARD_PROMPT } from "../src/agent-settings.js";

const fixture = {
  ok: true, version: 1,
  editorial: { product_summary: "Un standard intelligent", features: "Accueil des appels", faq: "Réponses vérifiées", objections: "", language_instructions: "Questions courtes" },
  plans: [{ name: "Essentiel", monthly_eur: 19.99, yearly_eur: 199.9, setup_eur: 79.2, outgoing_minutes_mobile_fr: 0,
    outgoing_description: "Aucun appel sortant", recharge_description: "", ovh_optional: { billed_separately: true } }],
};
const config = { sales_context: fixture, prospect_context: { companyName: "Entreprise test" } };

test("le contexte commercial injecte les tarifs actualisés dans les appels publics et froids", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting"]) {
    const settings = buildAgentSettings(config, purpose);
    const prompt = settings.agent.think.prompt;
    assert.match(prompt, /19\.99/);
    assert.match(prompt, /79\.2/);
    assert.match(prompt, /Entreprise test|Un standard intelligent/);
    assert.doesNotMatch(prompt, /neuf euros quatre-vingt-dix-neuf|cinquante-neuf euros quatre-vingt-dix-neuf/);
    assert.doesNotMatch(prompt, /« clian »|Allô Clian/);
  }
});

test("si l'API des prix échoue, l'agent ne connaît aucun ancien tarif", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting"]) {
    const prompt = buildAgentSettings({ sales_context: null }, purpose).agent.think.prompt;
    assert.match(prompt, /TARIFS INDISPONIBLES/);
    assert.doesNotMatch(prompt, /19\.99|39\.99|69\.99|9\.99|29\.99|59\.99/);
  }
});

test("le standard client conserve son prompt et ne dépend pas des prix commerciaux", () => {
  const prompt = buildAgentSettings({ company_name: "Entreprise cliente", agent_settings: { agentName: "Léa" } }, "standard").agent.think.prompt;
  assert.match(prompt, /Entreprise cliente/);
  assert.doesNotMatch(prompt, /TARIFS INDISPONIBLES/);
});

test("Olivia ne reçoit ni marque ni lien fournisseur dans le contexte commercial", () => {
  const sales = structuredClone(fixture);
  sales.editorial.product_summary = "Standard OVHcloud";
  sales.plans[0].ovh_optional = { billed_separately: true, conditions: "OVH", url: "https://www.ovhcloud.com/fr/phone/" };
  for (const purpose of ["public_prospecting", "cold_prospecting"]) {
    const prompt = buildAgentSettings({ sales_context: sales }, purpose).agent.think.prompt;
    assert.doesNotMatch(prompt, /\bovh\b|ovhcloud|ligne_ovh/i);
    assert.match(prompt, /19\.99/);
    assert.match(prompt, /MARQUE BLANCHE|Marque blanche/);
  }
});

test("la passerelle authentifie la lecture fraîche du contexte commercial", async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url, opts) => {
    calls++;
    assert.equal(url, salesContextUrl("https://alloclient.fr"));
    assert.equal(opts.headers.Authorization, "Bearer test-secret");
    return { ok: true, json: async () => fixture };
  };
  try {
    const cfg = { alloClientUrl: "https://alloclient.fr", gatewaySecret: "test-secret" };
    assert.equal((await fetchSalesContext(cfg)).plans[0].monthly_eur, 19.99);
    assert.equal((await fetchSalesContext(cfg)).plans[0].monthly_eur, 19.99);
    assert.equal(calls, 2, "aucun cache : relecture par appel");
  } finally { globalThis.fetch = previous; }
});

test("source tarifaire canonique sur le site : pas d'anciens tarifs dans les prompts", () => {
  const root = new URL("../../src/lib/demo-data.ts", import.meta.url);
  const priceSource = readFileSync(root, "utf8");
  assert.match(priceSource, /name: "Essentiel",[\s\S]{0,220}monthly: 19\.99/);
  assert.match(priceSource, /name: "Pro",[\s\S]{0,220}monthly: 39\.99/);
  assert.match(priceSource, /name: "Volume",[\s\S]{0,220}monthly: 69\.99/);
});


test("Olivia vend la prise en charge autonome, les actions et les comptes rendus (pas un renvoi vers la secrétaire)", () => {
  for (const prompt of [PUBLIC_PROSPECTING_PROMPT, COLD_PROSPECTING_PROMPT]) {
    assert.match(prompt, /demandes courantes/i);
    assert.match(prompt, /actions/i);
    assert.match(prompt, /comptes rendus?/i);
    assert.match(prompt, /secrétaire/i);
    assert.doesNotMatch(prompt, /Allo Client travaille avec elle/i);
    assert.doesNotMatch(prompt, /complément quand l'équipe est occupée/i);
  }
  assert.match(PUBLIC_PROSPECTING_PROMPT, /intégrations activées/i);
  assert.match(PUBLIC_PROSPECTING_PROMPT, /validation humaine/i);
  assert.match(COLD_PROSPECTING_PROMPT, /ne doit pas|ne parle jamais|jamais promettre/i);
  assert.doesNotMatch(STANDARD_PROMPT, /Tu es Olivia/);
});

test("les tarifs de ligne fournisseur ne sont pas injectés dans le prompt d'Olivia", () => {
  const copy = structuredClone(fixture);
  copy.plans[0].ovh_optional = {
    plan: "Découverte",
    monthly_ex_vat_eur: 0.99,
    monthly_inc_vat_eur: 1.19,
    conditions: "Frais de ligne interne",
    billed_separately: true,
  };
  for (const purpose of ["public_prospecting", "cold_prospecting"]) {
    const prompt = buildAgentSettings({ sales_context: copy }, purpose).agent.think.prompt;
    assert.match(prompt, /19\.99/);
    assert.doesNotMatch(prompt, /0\.99|1\.19|monthly_inc_vat_eur|ovh_optional|ligne_optionnelle/i);
    assert.match(prompt, /avant activation/);
  }
});

test("les interfaces commerciales ne lisent pas les prix des lignes internes", () => {
  for (const filename of [
    "../../src/routes/api/public/sales-chat.ts",
    "../../src/components/landing/pricing.tsx",
    "../../src/routes/onboarding.tsx",
    "../../src/lib/olivia-pricing.ts",
  ]) {
    const source = readFileSync(new URL(filename, import.meta.url), "utf8");
    assert.doesNotMatch(source, /plan\.ovh|item\.ovh/);
  }
});
