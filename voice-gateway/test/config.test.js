import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.js";
const fixture = {
  OVH_SIP_USERNAME: "test",
  OVH_SIP_PASSWORD: "test",
  OVH_SIP_SERVER: "test.invalid",
  DEEPGRAM_API_KEY: "test",
  ALLOCLIENT_API_URL: "https://allo-whisper.lovable.app/",
  VOICE_GATEWAY_SECRET: "test",
};
test("uses canonical app origin without losing authentication on a cross-origin redirect", () => {
  assert.equal(loadConfig(fixture).alloClientUrl, "https://alloclient.fr");
  assert.equal(
    loadConfig({ ...fixture, ALLOCLIENT_API_URL: "https://custom.invalid/" }).alloClientUrl,
    "https://custom.invalid",
  );
});
test("does not activate DeepSeek/OpenRouter without VPS credentials", () => {
  assert.equal(loadConfig(fixture).voiceEngine, "deepgram");
  assert.throws(
    () => loadConfig({ ...fixture, VOICE_ENGINE: "openrouter" }),
    /Configuration OpenRouter manquante/,
  );
});
