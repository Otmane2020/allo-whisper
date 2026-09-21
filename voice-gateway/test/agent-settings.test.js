import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ECOMMERCE_PROMPT,
  ONBOARDING_COURTESY_PROMPT,
  buildAgentSettings,
} from "../src/agent-settings.js";
const config = {
  company_name: "Meubles Durand",
  greeting_message: "Bonjour, bienvenue chez Meubles Durand.",
  voice_gender: "femme",
  transfer_number: "+33612345678",
};
test("utilise l'accueil personnalisé", () =>
  assert.equal(
    buildAgentSettings(config).agent.greeting,
    "Bonjour, bienvenue chez Meubles Durand.",
  ));
test("respecte aussi un accueil personnalisé contenant assistante virtuelle", () => {
  const settings = buildAgentSettings({
    ...config,
    greeting_message:
      "Bonjour et bienvenue. Je suis votre assistante virtuelle. Comment puis-je vous aider aujourd'hui ?",
  });
  assert.equal(
    settings.agent.greeting,
    "Bonjour et bienvenue. Je suis votre assistante virtuelle. Comment puis-je vous aider aujourd'hui ?",
  );
});
test("le ton configuré devient une instruction vocale explicite", () => {
  assert.match(
    buildAgentSettings({ ...config, agent_settings: { tone: "Direct" } }).agent.think.prompt,
    /Ton direct, réactif et concis/,
  );
});
test("utilise le nom de conseillère configuré", () => {
  const settings = buildAgentSettings({
    ...config,
    greeting_message: "",
    agent_settings: { agentName: "Inès" },
  });
  assert.match(settings.agent.greeting, /Inès à l'appareil/);
  assert.match(settings.agent.think.prompt, /Tu es Inès/);
});
test("configure l'audio 8 kHz et Nova-3 français stable", () => {
  const settings = buildAgentSettings(config);
  assert.equal(settings.audio.input.sample_rate, 8000);
  assert.equal(settings.audio.output.sample_rate, 8000);
  assert.equal(settings.agent.listen.provider.version, undefined);
  assert.equal(settings.agent.listen.provider.model, "nova-3");
  assert.equal(settings.agent.listen.provider.language, "fr");
  assert.equal(settings.agent.listen.provider.smart_format, undefined);
});
test("choisit la voix selon le genre", () => {
  assert.equal(buildAgentSettings(config).agent.speak.provider.model, "aura-2-agathe-fr");
  assert.equal(
    buildAgentSettings({ ...config, voice_gender: "homme" }).agent.speak.provider.model,
    "aura-2-hector-fr",
  );
});
test("reste sur Deepgram par défaut (compatibilité) même avec un ton configuré", () => {
  const settings = buildAgentSettings({ ...config, agent_settings: { tone: "Direct" } });
  assert.equal(settings.agent.speak.provider.type, "deepgram");
  assert.equal(settings.agent.speak.provider.model, "aura-2-agathe-fr");
});
test("expose les données métier, le transfert humain et la fin d'appel", () =>
  assert.deepEqual(
    buildAgentSettings(config).agent.think.functions.map((fn) => fn.name),
    [
      "search_pages",
      "search_catalog",
      "get_product",
      "check_stock",
      "get_order_status",
      "create_callback_request",
      "transfer_to_human",
      "end_call",
    ],
  ));
test("impose un style vocal humain, court, fiable et transparent", () => {
  assert.match(ECOMMERCE_PROMPT, /conseillère au téléphone/);
  assert.match(ECOMMERCE_PROMPT, /souriante dans la voix/);
  assert.match(ECOMMERCE_PROMPT, /première phrase/);
  assert.match(ECOMMERCE_PROMPT, /une ou deux phrases/);
  assert.match(ECOMMERCE_PROMPT, /conseillère téléphonique automatisée/);
  assert.match(ECOMMERCE_PROMPT, /N'invente jamais/);
  assert.match(ECOMMERCE_PROMPT, /une seule question précise à la fois/);
});
test("callPurpose=onboarding_courtesy sélectionne la persona d'accueil dédiée", () => {
  const settings = buildAgentSettings(config, "onboarding_courtesy");
  assert.match(settings.agent.think.prompt, /appel de bienvenue/);
  assert.match(settings.agent.greeting, /faire connaissance/);
  assert.deepEqual(
    settings.agent.think.functions.map((fn) => fn.name),
    ["end_call"],
  );
});
test("sans callPurpose (ou callPurpose SAV), on garde l'agent e-commerce habituel", () => {
  const settings = buildAgentSettings(config);
  assert.match(settings.agent.think.prompt, /conseillère téléphonique de/);
  assert.doesNotMatch(settings.agent.think.prompt, /appel de bienvenue/);
});
test("la démo publique utilise une persona de prospection sans outils client", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.greeting, /agent vocal IA d'AlloClient/);
  assert.match(settings.agent.think.prompt, /son activité/);
  assert.match(settings.agent.think.prompt, /aucun catalogue ni à aucune commande/);
  assert.deepEqual(settings.agent.think.functions.map((fn) => fn.name), ["end_call"]);
});
test("le prompt de courtoisie explique les prochaines étapes AlloClient", () => {
  assert.match(ONBOARDING_COURTESY_PROMPT, /Mon agent/);
  assert.match(ONBOARDING_COURTESY_PROMPT, /Shopify, WooCommerce ou PrestaShop/);
  assert.match(ONBOARDING_COURTESY_PROMPT, /N'invente jamais de fonctionnalité/);
});
