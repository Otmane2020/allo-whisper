import assert from "node:assert/strict";
import { test } from "node:test";
import { CallMetrics } from "../src/call-metrics.js";
import { buildAgentSettings } from "../src/agent-settings.js";
test("tracking attributes startup stages and provider latency without transcripts", () => {
  let time = 100;
  const m = new CallMetrics("call-test", () => time);
  time = 350;
  m.mark("config_done");
  time = 550;
  m.mark("answered");
  m.latency({
    total_latency: 0.8,
    stt_latency: 0.2,
    ttt_token_latency: 0.3,
    ttt_text_latency: 0.35,
    ttt_thinking_latency: 0.25,
    tts_latency: 0.1,
    secret: "never",
    content: "never",
  });
  m.latency({
    total_latency: 1.2,
    stt_latency: 0.4,
    ttt_token_latency: 0.5,
    ttt_text_latency: 0.55,
    ttt_thinking_latency: 0.45,
    tts_latency: 0.2,
  });
  m.latency({ total_latency: NaN });
  const s = m.snapshot("raccroche", { sent: 10 });
  assert.equal(s.startup_ms.config_done, 250);
  assert.equal(s.startup_ms.answered, 450);
  assert.equal(s.response_avg_ms, 1000);
  assert.equal(s.response_p95_ms, 1200);
  assert.equal(s.turns[0].stt_ms, 200);
  assert.deepEqual(s.component_avg_ms, {
    stt: 300,
    llm_first_token: 400,
    llm_first_text: 450,
    llm_thinking: 350,
    tts: 150,
    total: 1000,
  });
  assert.ok(!JSON.stringify(s).includes("never"));
});
test("no fabricated latency before reports", () =>
  assert.equal(new CallMetrics("test").snapshot("end").response_avg_ms, null));
test("French prompt uses the managed Deepgram Voice Agent stack with native French TTS", () => {
  const s = buildAgentSettings({ company_name: "Maison Martin" });
  assert.match(s.agent.think.prompt, /Maison Martin/);
  assert.ok(!s.agent.think.prompt.includes("{{company_name}}"));
  assert.match(s.agent.greeting, /Maison Martin/);
  assert.equal(s.agent.language, undefined);
  assert.equal(s.agent.listen.provider.version, "v2");
  assert.equal(s.agent.listen.provider.model, "flux-general-multi");
  assert.equal(s.agent.listen.provider.language, undefined);
  assert.deepEqual(s.agent.listen.provider.language_hints, ["fr"]);
  assert.equal(s.agent.listen.provider.eot_threshold, 0.7);
  assert.equal(s.agent.listen.provider.eager_eot_threshold, 0.45);
  assert.equal(s.agent.listen.provider.eot_timeout_ms, 2200);
  assert.equal(s.agent.think.provider.type, "google");
  assert.equal(s.agent.think.provider.model, "gemini-3.1-flash-lite");
  assert.equal(s.agent.think.endpoint, undefined);
  assert.equal(s.agent.think.context_length, undefined);
  assert.equal(s.agent.speak.provider.type, "deepgram");
  assert.match(s.agent.speak.provider.model, /^aura-2-.*-fr$/);
  assert.equal(s.agent.speak.provider.speed, undefined);
  assert.equal(s.audio.output.encoding, "mulaw");
  assert.ok(!/deepseek|openrouter/i.test(JSON.stringify(s)));
});
