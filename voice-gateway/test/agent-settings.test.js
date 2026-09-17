import assert from "node:assert/strict";
import { test } from "node:test";

import { ECOMMERCE_PROMPT, buildAgentSettings } from "../src/agent-settings.js";

const config = {
  greeting_message: "Bonjour, bienvenue chez Meubles Durand.",
  voice_gender: "femme",
  transfer_number: "+33612345678",
};

test("buildAgentSettings utilise le message d'accueil de l'entreprise", () => {
  const settings = buildAgentSettings(config);
  assert.equal(settings.agent.greeting, "Bonjour, bienvenue chez Meubles Durand.");
});

test("buildAgentSettings configure l'audio 8 kHz des deux côtés", () => {
  const settings = buildAgentSettings(config);
  assert.equal(settings.audio.input.sample_rate, 8000);
  assert.equal(settings.audio.output.sample_rate, 8000);
});

test("buildAgentSettings choisit la voix selon le genre", () => {
  assert.equal(buildAgentSettings(config).agent.speak.provider.model, "aura-2-agathe-fr");
  assert.equal(
    buildAgentSettings({ ...config, voice_gender: "homme" }).agent.speak.provider.model,
    "aura-2-hector-fr",
  );
});

test("buildAgentSettings expose transfert humain et fin d'appel", () => {
  const names = buildAgentSettings(config).agent.think.functions.map((f) => f.name);
  assert.deepEqual(names, ["transfer_to_human", "end_call"]);
});

test("le prompt impose le français et des réponses courtes", () => {
  assert.match(ECOMMERCE_PROMPT, /français/);
  assert.match(ECOMMERCE_PROMPT, /deux phrases/);
});
