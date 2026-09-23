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
    tts_latency: 0.1,
    secret: "never",
    content: "never",
  });
  m.latency({ total_latency: 1.2 });
  m.latency({ total_latency: NaN });
  const s = m.snapshot("raccroche", { sent: 10 });
  assert.equal(s.startup_ms.config_done, 250);
  assert.equal(s.startup_ms.answered, 450);
  assert.equal(s.response_avg_ms, 1000);
  assert.equal(s.response_p95_ms, 1200);
  assert.equal(s.turns[0].stt_ms, 200);
  assert.ok(!JSON.stringify(s).includes("never"));
});
test("no fabricated latency before reports", () =>
  assert.equal(new CallMetrics("test").snapshot("end").response_avg_ms, null));
test("French prompt interpolates company, uses supported settings, DeepSeek-only brain, no provider speed", () => {
  const s = buildAgentSettings({ company_name: "Maison Martin" });
  assert.match(s.agent.think.prompt, /Maison Martin/);
  assert.ok(!s.agent.think.prompt.includes("{{company_name}}"));
  assert.match(s.agent.greeting, /Maison Martin/);
  assert.equal(s.agent.language, undefined);
  assert.deepEqual(s.agent.listen.provider.language_hints, ["fr"]);
  assert.equal(s.agent.think.provider.model, "deepseek-v4-pro");
  assert.equal(s.agent.think.endpoint.url, "https://api.deepseek.com/chat/completions");
  assert.equal(s.agent.speak.provider.speed, undefined);
  assert.equal(s.audio.output.encoding, "mulaw");
  assert.ok(!/gemini|openrouter|gpt-/i.test(JSON.stringify(s)));
});
