import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COLD_PROSPECTING_PROMPT,
  PUBLIC_PROSPECTING_PROMPT,
  STANDARD_PROMPT,
  buildAgentSettings,
} from "../src/agent-settings.js";

const config = {
  company_name: "Entreprise Test",
  greeting_message: "Bonjour, Sophie à l'appareil chez Entreprise Test.",
  voice_gender: "femme",
  agent_settings: { agentName: "Sophie", knowledge: [{ question: "Horaires", answer: "9 h à 18 h" }] },
};
const names = (settings) => settings.agent.think.functions.map((item) => item.name);

test("Landing possède une identité, un prompt et des outils strictement dédiés", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.greeting, /^Bonjour, merci pour votre intérêt pour Allo Client/);
  assert.match(settings.agent.think.prompt, /a volontairement demandé cet appel/);
  assert.match(settings.agent.think.prompt, /Écoute et comprends avant de vendre/);
  assert.deepEqual(names(settings), ["get_sales_calendar_availability", "request_sales_demo", "end_call"]);
  assert.doesNotMatch(settings.agent.think.prompt, /appel sortant à froid/);
  assert.doesNotMatch(settings.agent.think.prompt, /standard téléphonique de/);
  assert.doesNotMatch(settings.agent.think.prompt, /consulter une commande/);
  assert.doesNotMatch(settings.agent.greeting, /agent IA|intelligence artificielle/i);
});

test("Cold demande la permission, n'invente pas une demande et expose le CRM exact", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.match(settings.agent.greeting, /trente secondes/);
  assert.match(settings.agent.think.prompt, /n'a pas demandé cet appel/);
  assert.match(settings.agent.think.prompt, /Il est interdit de prétendre/);
  assert.deepEqual(names(settings), [
    "get_sales_calendar_availability",
    "request_sales_demo",
    "update_prospect_status",
    "add_prospect_note",
    "schedule_sales_callback",
    "mark_do_not_contact",
    "end_call",
  ]);
  assert.doesNotMatch(settings.agent.greeting, /Ravi de faire votre connaissance/);
  assert.doesNotMatch(settings.agent.think.prompt, /standard téléphonique de/);
  assert.doesNotMatch(settings.agent.think.prompt, /consulter une commande/);
});

test("Standard utilise l'identité client et uniquement les outils métier", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.equal(settings.agent.greeting, config.greeting_message);
  assert.match(settings.agent.think.prompt, /Sophie, standard téléphonique de Entreprise Test/);
  assert.match(settings.agent.think.prompt, /9 h à 18 h/);
  assert.deepEqual(names(settings), [
    "search_pages",
    "search_catalog",
    "get_product",
    "check_stock",
    "get_order_status",
    "create_callback_request",
    "create_customer_appointment",
    "transfer_to_human",
    "end_call",
  ]);
  assert.doesNotMatch(settings.agent.think.prompt, /commerciale.*AlloClient/i);
  assert.doesNotMatch(settings.agent.think.prompt, /appel sortant à froid/);
  assert.equal(names(settings).includes("request_sales_demo"), false);
});

test("les trois contextes gardent Flux v2 en français sans agent.language", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.equal(settings.agent.listen.provider.type, "deepgram");
    assert.equal(settings.agent.listen.provider.version, "v2");
    assert.equal(settings.agent.listen.provider.model, "flux-general-multi");
    assert.deepEqual(settings.agent.listen.provider.language_hints, ["fr"]);
    assert.equal(settings.agent.listen.provider.smart_format, false);
    assert.equal(settings.agent.language, undefined);
  }
});

test("les références de commande restent littérales et la marque est prononcée en deux mots", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.match(settings.agent.think.prompt, /identifiant littéral, jamais une date/);
  assert.match(PUBLIC_PROSPECTING_PROMPT, /deux mots français distincts/);
  const orderTool = settings.agent.think.functions.find((item) => item.name === "get_order_status");
  assert.match(orderTool.parameters.properties.order_number.description, /sans conversion en date/);
});

test("les prompts sources sont indépendants", () => {
  assert.notEqual(PUBLIC_PROSPECTING_PROMPT, COLD_PROSPECTING_PROMPT);
  assert.notEqual(PUBLIC_PROSPECTING_PROMPT, STANDARD_PROMPT);
  assert.notEqual(COLD_PROSPECTING_PROMPT, STANDARD_PROMPT);
  assert.doesNotMatch(PUBLIC_PROSPECTING_PROMPT, /mark_do_not_contact/);
  assert.doesNotMatch(STANDARD_PROMPT, /request_sales_demo/);
});

test("un callPurpose inconnu retombe explicitement sur Standard", () => {
  assert.deepEqual(names(buildAgentSettings(config, "legacy_unknown")), names(buildAgentSettings(config, "standard")));
});

test("la courtoisie onboarding reste isolée et n'expose que end_call", () => {
  const settings = buildAgentSettings(config, "onboarding_courtesy");
  assert.match(settings.agent.greeting, /aider à bien démarrer/);
  assert.deepEqual(names(settings), ["end_call"]);
  assert.equal(settings.agent.language, undefined);
});
