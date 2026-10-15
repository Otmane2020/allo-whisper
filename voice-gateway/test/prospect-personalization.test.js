import test from "node:test";
import assert from "node:assert/strict";
import { buildAgentSettings } from "../src/agent-settings.js";
import { buildVoiceSkillsPrompt } from "../src/voice-skills.js";
import { isValidColdProspectContext } from "../src/prospect-context.js";
import { fetchProspectContext, prospectContextUrl } from "../src/alloclient.js";

const fixtures = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    companyName: "Webify App",
    activity: "Développement d'applications",
    facts: "Création de sites et d'applications sur mesure",
    phonePitch: "Quand un client appelle pour un nouveau projet, comment recueillez-vous sa demande ?",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    companyName: "Restaurant des Lilas",
    activity: "Restaurant",
    facts: "Cuisine française sur place, informations sur la carte",
    phonePitch: "Comment traitez-vous les demandes téléphoniques sur les horaires ou la carte ?",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    companyName: "Le Bar des Quais",
    activity: "Bar",
    facts: "Programmation de concerts du vendredi",
    phonePitch: "Comment renseignez-vous les clients qui appellent au sujet de vos concerts ?",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    companyName: "La Boutique des Pins",
    activity: "E-commerce",
    eShop: true,
    facts: "Vente en ligne de mobilier et livraison à domicile",
    phonePitch: "Comment les appels relatifs au suivi des commandes sont-ils traités ?",
  },
];

test("les profils Webify, restaurant, bar et boutique restent indépendants", () => {
  for (const prospect of fixtures) {
    assert.ok(isValidColdProspectContext(prospect.id, prospect));
    const prompt = buildAgentSettings({ prospect_context: prospect }, "cold_prospecting").agent.think.prompt;
    assert.ok(prompt.includes(prospect.companyName), prospect.companyName);
    assert.ok(prompt.includes(prospect.facts), prospect.companyName);
    assert.ok(prompt.includes(prospect.phonePitch), prospect.companyName);
    for (const other of fixtures.filter((row) => row.id !== prospect.id)) {
      assert.ok(!prompt.includes(other.companyName), `${prospect.companyName}: fuite du nom ${other.companyName}`);
      assert.ok(!prompt.includes(other.facts), `${prospect.companyName}: fuite des faits de ${other.companyName}`);
    }
  }
});

test("un ID manquant, un brief étranger ou un nom vide bloque la prospection", () => {
  const webify = fixtures[0];
  assert.equal(isValidColdProspectContext(null, webify), false);
  assert.equal(isValidColdProspectContext(webify.id, null), false);
  assert.equal(isValidColdProspectContext(webify.id, fixtures[1]), false);
  assert.equal(isValidColdProspectContext(webify.id, { ...webify, id: fixtures[2].id }), false);
  assert.equal(isValidColdProspectContext(webify.id, { ...webify, companyName: "  " }), false);
});

test("un ancien pitch standardisé ne doit pas être récité dans le prompt", () => {
  const prospect = {
    ...fixtures[0],
    phonePitch: "Allô Client est un standard IA. Aujourd'hui, vous avez déjà un standard téléphonique qui répond à vos appels clients ?",
  };
  const prompt = buildAgentSettings({ prospect_context: prospect }, "cold_prospecting").agent.think.prompt;
  assert.doesNotMatch(prompt, /Aujourd'hui, vous avez déjà un standard téléphonique qui répond à vos appels clients/);
  assert.match(prompt, /Création de sites et d'applications sur mesure/);
  assert.match(prompt, /question ouverte adaptée à CETTE activité/);
});

test("le skill Deepgram actif n'impose plus de question identique à tous les secteurs", () => {
  const prompt = buildVoiceSkillsPrompt("cold_prospecting");
  assert.match(prompt, /question métier ouverte et adaptée/);
  assert.doesNotMatch(prompt, /puis demande : « Aujourd'hui, vous avez déjà un standard téléphonique/);
});

test("le contexte prospect n'apparaît ni sur la landing ni dans le standard client", () => {
  for (const purpose of ["public_prospecting", "standard"]) {
    const prompt = buildAgentSettings({ prospect_context: fixtures[0] }, purpose).agent.think.prompt;
    assert.ok(!prompt.includes(fixtures[0].companyName));
    assert.ok(!prompt.includes(fixtures[0].facts));
  }
});

test("la lecture distante récupère la fiche correspondant à l'ID demandé", async () => {
  const originalFetch = globalThis.fetch;
  const selected = fixtures[2];
  let requested = null;
  globalThis.fetch = async (url, options) => {
    requested = url;
    assert.equal(options.headers.Authorization, "Bearer test-secret");
    return { ok: true, json: async () => ({ ok: true, prospect: selected }) };
  };
  try {
    const cfg = { alloClientUrl: "https://alloclient.test", gatewaySecret: "test-secret" };
    const loaded = await fetchProspectContext(cfg, selected.id);
    assert.equal(requested, prospectContextUrl(cfg.alloClientUrl, selected.id));
    assert.ok(isValidColdProspectContext(selected.id, loaded));
    assert.equal(isValidColdProspectContext(fixtures[0].id, loaded), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
