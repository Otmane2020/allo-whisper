import assert from "node:assert/strict";
import { test } from "node:test";
import { CallSession } from "../src/call.js";
import {
  createMulawSpeedState,
  createMulawTempoState,
  decodeMulaw,
  encodeMulaw,
  flushMulawTempo,
  speedUpMulaw,
  tempoMulaw,
} from "../src/mulaw-speed.js";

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

test("call audio préserve le flux Aura natif même si une ancienne variable TTS_SPEED vaut 1.2", () => {
  const chunks = [], callbacks = {};
  const session = new CallSession({ ari: {}, cfg: { ttsSpeed: 1.2 }, rtp: { pushAudio: (b) => chunks.push(b), clearAudio: () => {}, flushAudio: () => {} }, channel: { id: "t" }, calledNumber: "t", state: {} });
  session.dg = { on: (name, fn) => { callbacks[name] = fn; } };
  session.config = {};
  session.wireDeepgram("t");
  for (let i = 0; i < 50; i++) callbacks.audio(Buffer.alloc(160, 0x80));
  const total = Buffer.concat(chunks).length;
  assert.equal(total, 8000);
});


test("tempo x1.2 raccourcit la durée sans accélérer le pitch du signal", () => {
  const sampleRate = 8000;
  const tone = Buffer.from(
    Array.from({ length: sampleRate }, (_, i) =>
      encodeMulaw(8000 * Math.sin((2 * Math.PI * 440 * i) / sampleRate)),
    ),
  );
  const state = createMulawTempoState(1.2);
  const parts = [];
  for (let i = 0; i < tone.length; i += 160) {
    const part = tempoMulaw(tone.subarray(i, i + 160), 1.2, state);
    if (part.length) parts.push(part);
  }
  parts.push(flushMulawTempo(state));
  const out = Buffer.concat(parts);
  assert.ok(Math.abs(out.length - sampleRate / 1.2) < 240, `length ${out.length}`);

  const pcm = Array.from(out, decodeMulaw);
  let crossings = 0;
  for (let i = 1; i < pcm.length; i++) {
    if ((pcm[i - 1] < 0 && pcm[i] >= 0) || (pcm[i - 1] >= 0 && pcm[i] < 0)) crossings++;
  }
  const hz = crossings / 2 / (out.length / sampleRate);
  assert.ok(hz > 390 && hz < 490, `pitch ${hz.toFixed(1)} Hz`);
});

test("CallSession applique le tempo 1.2 uniquement au cold prospecting", () => {
  const coldChunks = [];
  const coldCallbacks = {};
  const cold = new CallSession({
    ari: {},
    cfg: {},
    rtp: {
      pushAudio: (b) => coldChunks.push(b),
      clearAudio: () => {},
      flushAudio: () => {},
      waitForDrain: async () => {},
    },
    channel: { id: "cold" },
    calledNumber: "x",
    callPurpose: "cold_prospecting",
    state: {},
  });
  cold.dg = { on: (name, fn) => { coldCallbacks[name] = fn; } };
  cold.config = {};
  cold.wireDeepgram("cold");
  for (let i = 0; i < 50; i++) coldCallbacks.audio(Buffer.alloc(160, 0x80));
  coldCallbacks.audioDone();
  const coldTotal = Buffer.concat(coldChunks).length;
  assert.ok(coldTotal < 7200 && coldTotal > 6200, `cold bytes ${coldTotal}`);

  const standardChunks = [];
  const standardCallbacks = {};
  const standard = new CallSession({
    ari: {},
    cfg: {},
    rtp: {
      pushAudio: (b) => standardChunks.push(b),
      clearAudio: () => {},
      flushAudio: () => {},
      waitForDrain: async () => {},
    },
    channel: { id: "standard" },
    calledNumber: "x",
    callPurpose: "standard",
    state: {},
  });
  standard.dg = { on: (name, fn) => { standardCallbacks[name] = fn; } };
  standard.config = {};
  standard.wireDeepgram("standard");
  for (let i = 0; i < 50; i++) standardCallbacks.audio(Buffer.alloc(160, 0x80));
  assert.equal(Buffer.concat(standardChunks).length, 8000);
});
