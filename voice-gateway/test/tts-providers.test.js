import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSpeakConfig, SPEAK_VOICES } from "../src/tts-providers.js";

test("buildSpeakConfig choisit la voix féminine par défaut", () => {
  const speak = buildSpeakConfig({ voiceGender: "femme" });
  assert.deepEqual(speak, { provider: { type: "deepgram", version: "v1", model: SPEAK_VOICES.femme } });
});

test("buildSpeakConfig choisit la voix masculine configurée", () => {
  const speak = buildSpeakConfig({ voiceGender: "homme" });
  assert.deepEqual(speak, { provider: { type: "deepgram", version: "v1", model: SPEAK_VOICES.homme } });
});

test("buildSpeakConfig retombe sur la voix féminine pour un genre inconnu", () => {
  const speak = buildSpeakConfig({ voiceGender: "inconnu" });
  assert.deepEqual(speak, { provider: { type: "deepgram", version: "v1", model: SPEAK_VOICES.femme } });
});
