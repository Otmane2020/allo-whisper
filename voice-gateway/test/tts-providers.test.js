import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildSpeakConfig,
  energyFromTone,
  isElevenLabsConfigured,
  SPEAK_VOICES,
} from "../src/tts-providers.js";

test("energyFromTone mappe chaque ton existant vers un niveau d'énergie", () => {
  assert.equal(energyFromTone("Chaleureux"), "chaleureuse");
  assert.equal(energyFromTone("Professionnel"), "posee");
  assert.equal(energyFromTone("Direct"), "dynamique");
  assert.equal(energyFromTone("Rassurant"), "calme");
});

test("energyFromTone retombe sur chaleureuse pour un ton inconnu ou absent", () => {
  assert.equal(energyFromTone(undefined), "chaleureuse");
  assert.equal(energyFromTone("Inexistant"), "chaleureuse");
});

test("isElevenLabsConfigured exige la clé API ET la voix", () => {
  assert.equal(isElevenLabsConfigured({}), false);
  assert.equal(isElevenLabsConfigured({ elevenLabsApiKey: "k" }), false);
  assert.equal(isElevenLabsConfigured({ elevenLabsVoiceId: "v" }), false);
  assert.equal(isElevenLabsConfigured({ elevenLabsApiKey: "k", elevenLabsVoiceId: "v" }), true);
});

test("buildSpeakConfig par défaut reste Deepgram, sans champ d'énergie superflu", () => {
  const speak = buildSpeakConfig({ voiceGender: "femme" });
  assert.deepEqual(speak, { provider: { type: "deepgram", model: SPEAK_VOICES.femme } });
});

test("buildSpeakConfig ignore eleven_labs si la config est incomplète", () => {
  const speak = buildSpeakConfig({
    voiceGender: "homme",
    provider: "eleven_labs",
    elevenLabsApiKey: "sk-test",
    // elevenLabsVoiceId manquant
  });
  assert.equal(speak.provider.type, "deepgram");
  assert.equal(speak.provider.model, SPEAK_VOICES.homme);
});

test("buildSpeakConfig route vers ElevenLabs seulement une fois tout configuré", () => {
  const speak = buildSpeakConfig({
    voiceGender: "femme",
    energy: "dynamique",
    provider: "eleven_labs",
    elevenLabsApiKey: "sk-test",
    elevenLabsVoiceId: "voice-123",
  });
  assert.equal(speak.provider.type, "eleven_labs");
  assert.equal(speak.provider.voice_id, "voice-123");
  assert.ok(speak.provider.voice_settings.stability < 0.5);
});

test("buildSpeakConfig normalise une énergie invalide", () => {
  const speak = buildSpeakConfig({
    voiceGender: "femme",
    energy: "n'importe quoi",
    provider: "eleven_labs",
    elevenLabsApiKey: "sk-test",
    elevenLabsVoiceId: "voice-123",
  });
  assert.equal(speak.provider.type, "eleven_labs");
  assert.ok(speak.provider.voice_settings);
});
