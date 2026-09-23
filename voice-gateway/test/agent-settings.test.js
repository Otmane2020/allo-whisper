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

test("Landing rappelle uniquement les prospects qui ont demandé à être rappelés", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.greeting, /^Bonjour, c'est Olivia d'AlloClient/);
  assert.match(settings.agent.greeting, /demandé à être rappelé/);
  assert.match(settings.agent.think.prompt, /Ce n'est PAS un appel à froid/);
  assert.match(settings.agent.think.prompt, /démonstration personnalisée avec un expert/);
  assert.deepEqual(names(settings), ["get_sales_calendar_availability", "request_sales_demo", "end_call"]);
  assert.match(settings.agent.think.prompt, /réserver un créneau plus tard/);
  assert.doesNotMatch(settings.agent.think.prompt, /schedule_sales_callback/);
  assert.match(settings.agent.think.prompt, /Ne promets jamais un simple rappel programmé depuis ce parcours/);
  assert.match(settings.agent.think.prompt, /frais d'installation actuellement offerts/i);
  assert.match(settings.agent.think.prompt, /Ne promets jamais un nouveau rappel depuis un répondeur/);
  assert.doesNotMatch(settings.agent.think.prompt, /appel sortant à froid depuis le module Prospects/);
  assert.doesNotMatch(settings.agent.greeting, /agent IA|intelligence artificielle/i);
});

test("Cold est piloté par l'intention et non par un questionnaire", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.equal(settings.agent.greeting, "Bonjour, je suis Olivia d'AlloClient. Comment allez-vous ?");
  assert.match(settings.agent.think.prompt, /Avoir une vraie conversation, pas réciter un script ni remplir un questionnaire/);
  assert.match(settings.agent.think.prompt, /Ne pose pas une question à chaque tour/);
  assert.match(settings.agent.think.prompt, /deux questions de découverte suffisent généralement/i);
  assert.match(settings.agent.think.prompt, /Si le besoin est clair, arrête de qualifier/);
  assert.match(settings.agent.think.prompt, /Je vous dérange peut-être/);
  assert.match(settings.agent.think.prompt, /Chez vous, ça se passe comment quand le téléphone sonne/);
  assert.match(settings.agent.think.prompt, /Vos clients appellent surtout pour quoi/);
  assert.match(settings.agent.think.prompt, /ne demande pas le volume d'appels juste pour suivre une checklist/i);
  assert.match(settings.agent.think.prompt, /Les offres commencent à 79 € par mois/);
  assert.deepEqual(names(settings), [
    "get_sales_calendar_availability",
    "request_sales_demo",
    "update_prospect_status",
    "schedule_sales_callback",
    "mark_do_not_contact",
    "end_call",
  ]);
  assert.equal(settings.agent.think.provider.temperature, 0.35);
  assert.doesNotMatch(settings.agent.greeting, /20 secondes/);
});

test("Standard utilise l'identité client et uniquement les outils métier", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.equal(settings.agent.greeting, config.greeting_message);
  assert.match(settings.agent.think.prompt, /Sophie, l'assistante téléphonique de Entreprise Test/);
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
  assert.doesNotMatch(settings.agent.think.prompt, /commerciale.*Allo Client/i);
  assert.doesNotMatch(settings.agent.think.prompt, /appel sortant à froid/);
  assert.equal(names(settings).includes("request_sales_demo"), false);
  assert.match(settings.agent.think.prompt, /L'accueil configuré de l'entreprise/);
  assert.match(settings.agent.think.prompt, /Ne redemande pas son numéro par défaut/);
  assert.match(settings.agent.think.prompt, /missing_phone=true/);
  assert.match(settings.agent.think.prompt, /exige toujours une référence de commande ET une identité/);
  assert.match(settings.agent.think.prompt, /numéro de téléphone de l'appelant ne remplace jamais la référence/);
  assert.match(settings.agent.think.prompt, /DEMANDE de rendez-vous/);
  assert.match(settings.agent.think.prompt, /Votre demande de rendez-vous est bien enregistrée/);
  const callbackTool = settings.agent.think.functions.find((item) => item.name === "create_callback_request");
  const appointmentTool = settings.agent.think.functions.find((item) => item.name === "create_customer_appointment");
  assert.equal(callbackTool.parameters.required.includes("phone"), false);
  assert.equal(appointmentTool.parameters.required.includes("phone"), false);
  // Isolation : Standard ne doit jamais représenter Allo Client commercialement.
  assert.doesNotMatch(settings.agent.think.prompt, /Tu es Olivia/);
});

test("les trois contextes utilisent Nova-3 v1 français comme le Playground Deepgram", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.equal(settings.agent.listen.provider.type, "deepgram");
    assert.equal(settings.agent.listen.provider.version, "v1");
    assert.equal(settings.agent.listen.provider.model, "nova-3");
    assert.equal(settings.agent.listen.provider.language, "fr");
    assert.equal(settings.agent.listen.provider.language_hints, undefined);
    assert.equal(settings.agent.listen.provider.eot_threshold, undefined);
    assert.equal(settings.agent.listen.provider.eager_eot_threshold, undefined);
    assert.equal(settings.agent.listen.provider.eot_timeout_ms, undefined);
    assert.equal(settings.agent.listen.provider.keyterms, undefined);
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

test("aucun prompt commercial ne prétend que le prospect a demandé l'appel à froid", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.doesNotMatch(settings.agent.think.prompt, /vous avez demandé (une démonstration|à être recontacté)/i);
});


test("les scénarios commerciaux ne promettent jamais un e-mail sans outil", () => {
  const landing = buildAgentSettings(config, "public_prospecting");
  assert.match(landing.agent.think.prompt, /Je ne peux pas déclencher l'envoi d'un e-mail depuis cet appel/);
  assert.match(landing.agent.think.prompt, /Ne dis jamais .*je vous l'envoie.*sans outil d'envoi réellement disponible et réussi/s);

  const cold = buildAgentSettings(config, "cold_prospecting");
  assert.match(cold.agent.think.prompt, /Aucun outil e-mail n'est disponible/);
  assert.match(cold.agent.think.prompt, /ne prétends jamais envoyer un e-mail/i);
});

test("aucune température fantôme n'est envoyée au moteur", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.equal(settings.agent.think.temperature, undefined);
  }
});


test("Landing ne promet jamais un rappel simple non supporté", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.equal(names(settings).includes("schedule_sales_callback"), false);
  assert.match(settings.agent.think.prompt, /get_sales_calendar_availability/);
  assert.match(settings.agent.think.prompt, /request_sales_demo/);
});

test("Cold reste fluide et s'arrête immédiatement après un refus", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.match(settings.agent.think.prompt, /Une prise de parole = une réponse cohérente/);
  assert.match(settings.agent.think.prompt, /Jamais « Parfait\. » ou « D'accord\. » seuls/);
  assert.match(settings.agent.think.prompt, /Si elle te coupe, abandonne ta phrase/);
  assert.match(settings.agent.think.prompt, /Après un refus clair, aucune nouvelle question/);
  assert.match(settings.agent.think.prompt, /Je comprends\. Retenez simplement AlloClient\.fr/);
  assert.match(settings.agent.think.prompt, /seconde tentative/i);
});

test("Standard ne prétend pas retrouver une commande uniquement au téléphone", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.doesNotMatch(
    settings.agent.think.prompt,
    /numéro de téléphone de l'appelant suffit réellement à identifier une commande/,
  );
  assert.match(settings.agent.think.prompt, /Demande toujours la référence de commande/);
});


test("Landing utilise prénom et activité fournis sans les redemander", () => {
  const settings = buildAgentSettings(config, "public_prospecting", {
    leadName: "Thomas",
    leadActivity: "Restaurant",
  });
  assert.match(settings.agent.greeting, /^Bonjour Thomas, c'est Olivia d'AlloClient/);
  assert.match(settings.agent.think.prompt, /"first_name":"Thomas"/);
  assert.match(settings.agent.think.prompt, /"activity":"Restaurant"/);
  assert.match(settings.agent.think.prompt, /Si first_name est renseigné, ne redemande jamais le prénom/);
  assert.match(settings.agent.think.prompt, /Si activity est renseignée, ne redemande jamais l'activité/);
  assert.match(settings.agent.think.prompt, /uniquement des DONNÉES/);
  assert.match(settings.agent.think.prompt, /Ordre prioritaire du Landing/);
  assert.match(settings.agent.think.prompt, /commerce → stock\/commandes/);
});

test("Landing demande naturellement les données absentes seulement", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.think.prompt, /Au fait, je peux avoir votre prénom/);
  assert.match(settings.agent.think.prompt, /Et vous faites quoi comme activité/);
  assert.match(settings.agent.think.prompt, /demander uniquement la donnée qui manquerait encore/);
});

test("Landing demande de clarifier au lieu d'inventer quand la réponse est ambiguë", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.think.prompt, /qu'est-ce qui vous a amené sur AlloClient aujourd'hui/i);
  assert.match(settings.agent.think.prompt, /UNE seule réponse cohérente/);
  assert.match(settings.agent.think.prompt, /Ne répète jamais « Bonjour » après l'accueil initial/);
  assert.match(settings.agent.think.prompt, /C'est Olivia d'AlloClient\. Vous aviez demandé à être rappelé pour notre standard téléphonique/);
  assert.match(settings.agent.think.prompt, /ne la relance surtout pas avec une nouvelle question/);
  assert.match(settings.agent.think.prompt, /Ne repose jamais mot pour mot une question posée dans les deux tours précédents/);
  assert.match(settings.agent.think.prompt, /On n'a pas de service client/);
  assert.match(settings.agent.think.prompt, /qui répond quand le téléphone sonne/);
  assert.match(settings.agent.think.prompt, /NE DEVINE PAS/);
  assert.match(settings.agent.think.prompt, /phrase mal transcrite en besoin commercial inventé/);
  assert.match(settings.agent.think.prompt, /Si la personne te coupe, abandonne la phrase en cours/);
});


test("Deepgram Voice Agent utilise Gemini 3.1 Flash Lite managé sans endpoint externe", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.equal(settings.agent.think.provider.type, "google");
    assert.equal(settings.agent.think.provider.model, "gemini-3.1-flash-lite");
    if (purpose === "cold_prospecting") assert.equal(settings.agent.think.provider.temperature, 0.35);
    else assert.equal(settings.agent.think.provider.temperature, undefined);
    assert.equal(settings.agent.think.endpoint, undefined);
    assert.equal(settings.agent.think.context_length, undefined);
  }
});

test("les prompts restent sous la limite Deepgram des LLM managés", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.ok(settings.agent.think.prompt.length < 25000, `${purpose}: ${settings.agent.think.prompt.length}`);
  }
});


test("Landing et Cold utilisent toujours Aura-2 Agathe FR native Deepgram", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting"]) {
    const settings = buildAgentSettings({ ...config, voice_gender: "homme" }, purpose);
    assert.equal(settings.agent.speak.provider.type, "deepgram");
    assert.equal(settings.agent.speak.provider.version, "v1");
    assert.equal(settings.agent.speak.provider.model, "aura-2-agathe-fr");
    assert.equal(settings.agent.speak.endpoint, undefined);
  }
});

test("la téléphonie conserve le G.711 mu-law 8 kHz malgré le Playground navigateur en linear16", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.deepEqual(settings.audio.input, { encoding: "mulaw", sample_rate: 8000 });
  assert.deepEqual(settings.audio.output, { encoding: "mulaw", sample_rate: 8000, container: "none" });
});


test("les fonctions Deepgram restent compatibles avec Gemini", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    const serialized = JSON.stringify(settings.agent.think.functions);
    assert.equal(serialized.includes("additionalProperties"), false);
  }
});


test("Cold choisit une seule prochaine étape au lieu de réciter trois closings", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.match(settings.agent.think.prompt, /propose UNE étape adaptée/);
  assert.match(settings.agent.think.prompt, /Besoin simple/);
  assert.match(settings.agent.think.prompt, /Besoin plus complexe/);
  assert.match(settings.agent.think.prompt, /Ne propose jamais trois options à la fois/);
  assert.doesNotMatch(settings.agent.think.prompt, /CLOSING 1/);
  assert.doesNotMatch(settings.agent.think.prompt, /CLOSING 2/);
  assert.doesNotMatch(settings.agent.think.prompt, /CLOSING 3/);
});

test("Cold reste court pour limiter la latence du LLM", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.ok(settings.agent.think.prompt.length < 6500, `cold prompt: ${settings.agent.think.prompt.length}`);
  assert.doesNotMatch(settings.agent.think.prompt, /ACCUEIL\s*→ QUESTION SIMPLE/);
  assert.doesNotMatch(settings.agent.think.prompt, /CE SCRIPT COLD EST AUTONOME ET PRIORITAIRE/);
  assert.equal(names(settings).includes("add_prospect_note"), false);
});

