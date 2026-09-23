import assert from "node:assert/strict";
import { test } from "node:test";
import { CallSession } from "../src/call.js";
import { createMulawSpeedState, decodeMulaw, encodeMulaw, speedUpMulaw } from "../src/mulaw-speed.js";

test("mu-law encode/decode round-trips every G.711 code value", () => {
  for (let u = 0; u < 256; u++) {
    const pcm = decodeMulaw(u);
    assert.equal(decodeMulaw(encodeMulaw(pcm)) + 0, pcm + 0, `code ${u}`);
  }
});

test("speed 1 leaves native Deepgram audio untouched", () => {
  const input = Buffer.from([1, 2, 3, 4]);
  assert.equal(speedUpMulaw(input, 1), input);
});

test("streamed x1.2 keeps the exact ratio and is identical to one-shot processing", () => {
  const tone = Buffer.from(Array.from({ length: 8000 }, (_, i) => encodeMulaw(8000 * Math.sin((2 * Math.PI * 440 * i) / 8000))));
  const state = createMulawSpeedState();
  const parts = [];
  for (let i = 0; i < tone.length; i += 160) parts.push(speedUpMulaw(tone.subarray(i, i + 160), 1.2, state));
  const streamed = Buffer.concat(parts);
  const oneShot = speedUpMulaw(tone, 1.2, createMulawSpeedState());
  assert.ok(Math.abs(streamed.length - 8000 / 1.2) <= 1, `length ${streamed.length}`);
  assert.deepEqual(streamed, oneShot);
});

test("call audio goes through speedUpMulaw when TTS_SPEED=1.2", () => {
  const chunks = [], callbacks = {};
  const session = new CallSession({ ari: {}, cfg: { ttsSpeed: 1.2 }, rtp: { pushAudio: (b) => chunks.push(b), clearAudio: () => {}, flushAudio: () => {} }, channel: { id: "t" }, calledNumber: "t", state: {} });
  session.dg = { on: (name, fn) => { callbacks[name] = fn; } };
  session.config = {};
  session.wireDeepgram("t");
  for (let i = 0; i < 50; i++) callbacks.audio(Buffer.alloc(160, 0x80));
  const total = Buffer.concat(chunks).length;
  assert.ok(Math.abs(total - 8000 / 1.2) <= 1, `total ${total}`);
});
