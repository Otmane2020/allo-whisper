import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fetchSalesContext, salesContextUrl } from "../src/alloclient.js";
import { buildAgentSettings, PUBLIC_PROSPECTING_PROMPT, COLD_PROSPECTING_PROMPT, STANDARD_PROMPT } from "../src/agent-settings.js";

const fixture = {
  ok: true,
  version: 2,
  pricing: { mode: "personalized_quote", from_monthly_eur: null, final_price_requires_quote: true },
  editorial: {
    product_summary: "Un standard intelligent",
    features: "Accueil des appels",
    faq: "Réponses vérifiées",
    objections: "",
    language_instructions: "Questions courtes",
  },
};
const config = { sales_context: fixture, prospect_context: { companyName: "Entreprise test" } };
const commercialPurposes = ["public_prospecting", "cold_prospecting"];

test("Olivia ne reçoit aucun prix d’appel et reste sur le devis personnalisé", () => {
  for (const purpose of commercialPurposes) {
    const prompt = buildAgentSettings(config, purpose).agent.think.prompt;
    assert.doesNotMatch(prompt, /9,99|19,99|39,99|69,99|euros par mois/i);
    assert.match(prompt, /TARIFICATION SUR DEVIS/i);
    assert.match(prompt, /petit (?:commerce|commerçant)/i);
    assert.match(prompt, /Entreprise test|Un standard intelligent/);
    assert.doesNotMatch(prompt, /prix_mensuel_eur|installation_eur|minutes_sortantes_mobiles_fr|tarifs":\[/i);
    assert.doesNotMatch(prompt, /19[.,]99|39[.,]99|69[.,]99|79[.,]2|neuf euros quatre-vingt-dix-neuf/i);
    assert.doesNotMatch(prompt, /Allô Clian/);
  }
});

test("même une ancienne grille reçue du réseau ne peut fuiter dans le prompt", () => {
  const old = {
    ...fixture,
    version: 1,
    plans: [{ name: "Pro", monthly_eur: 39.99, setup_eur: 79.2, ovh_optional: { conditions: "OVH" } }],
  };
  for (const purpose of commercialPurposes) {
    const prompt = buildAgentSettings({ sales_context: old }, purpose).agent.think.prompt;
    assert.match(prompt, /TARIFS INDISPONIBLES/);
    assert.doesNotMatch(prompt, /9,99 €|39,99 €|79,20 €/);
    assert.doesNotMatch(prompt, /39[.,]99|79[.,]2|OVH/i);
  }
});

test("les anciennes références chiffrées stockées dans la FAQ sont supprimées", () => {
  const dirty = structuredClone(fixture);
  dirty.editorial.faq = "Comment fonctionne Allô Client ? Il gère les appels.\nLe forfait Pro coûte 39,99 € par mois.\nUne action configurée permet de traiter une demande.";
  dirty.editorial.objections = "Installation 79,20 €.\nSeuls les besoins autorisés sont traités.";
  dirty.editorial.product_summary = "Produit Allô Client pour les entreprises.";
  dirty.editorial.features = "Standard OVHcloud pour les appels.\nTransfert à un humain si configuré.";
  for (const purpose of commercialPurposes) {
    const prompt = buildAgentSettings({ sales_context: dirty }, purpose).agent.think.prompt;
    assert.doesNotMatch(prompt, /39[.,]99|79[.,]20|OVHcloud/i);
    assert.match(prompt, /Une action configurée|Seuls les besoins autorisés/);
  }
});

test("en absence d'API, aucun ancien prix mais la promesse marketing reste disponible", () => {
  for (const purpose of commercialPurposes) {
    const prompt = buildAgentSettings({ sales_context: null }, purpose).agent.think.prompt;
    assert.match(prompt, /TARIFS INDISPONIBLES/);
    assert.doesNotMatch(prompt, /9,99 € par mois|19,99 € par mois|39,99 € par mois|69,99 € par mois/);
    assert.doesNotMatch(prompt, /19[.,]99|39[.,]99|69[.,]99/);
  }
});

test("le standard client est totalement isolé du prix commercial d'Olivia", () => {
  const prompt = buildAgentSettings({ company_name: "Entreprise cliente", agent_settings: { agentName: "Léa" } }, "standard").agent.think.prompt;
  assert.match(prompt, /Entreprise cliente/);
  assert.doesNotMatch(prompt, /TARIFS INDISPONIBLES|9,99 € par mois/);
});

test("la passerelle authentifie et rafraîchit le contexte de devis à chaque appel", async () => {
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
    assert.equal((await fetchSalesContext(cfg)).pricing.mode, "personalized_quote");
    assert.equal((await fetchSalesContext(cfg)).pricing.from_monthly_eur, null);
    assert.equal(calls, 2, "aucun cache : relecture par appel");
  } finally { globalThis.fetch = previous; }
});

test("la passerelle rejette les anciens payloads tarifaires v1", async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ ok: true, version: 1, plans: [{ monthly_eur: 19.99 }] }) });
  try {
    await assert.rejects(fetchSalesContext({ alloClientUrl: "https://alloclient.fr", gatewaySecret: "test" }), /invalide/);
  } finally { globalThis.fetch = previous; }
});

test("l'API ne transmet plus de catalogue tarifaire, l'accroche site passe sur devis", () => {
  const route = readFileSync(new URL("../../src/routes/api/public/telephony/sales-context.ts", import.meta.url), "utf8");
  const pricing = readFileSync(new URL("../../src/components/landing/pricing.tsx", import.meta.url), "utf8");
  assert.match(route, /version: 2/);
  assert.match(route, /pricing: oliviaQuotePricing\(\)/);
  assert.doesNotMatch(route, /plans: oliviaSalesPlans\(\)/);
  assert.doesNotMatch(pricing, /À partir de/);
  assert.doesNotMatch(pricing, /9,99 €|19,99 €|39,99 €|69,99 €/);
  assert.match(pricing, /devis/i);
  assert.doesNotMatch(pricing, /plans\.map|annuel · 2 mois offerts/i);
});

test("Olivia vend la prise en charge autonome, les actions et les comptes rendus", () => {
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
  assert.match(COLD_PROSPECTING_PROMPT, /ne doit pas|ne parle jamais|jamais promettre|ne promets jamais/i);
  assert.doesNotMatch(STANDARD_PROMPT, /Tu es Olivia/);
});
