import assert from "node:assert/strict";
import { test } from "node:test";
import { VoiceSpeedUp, clampVoiceSpeed } from "../src/speed.js";
import { decodeMulaw, encodeMulaw } from "../src/voice-codec.js";
const tone = Buffer.alloc(16000);
for (let i = 0; i < 8000; i++) tone.writeInt16LE(Math.round(12000 * Math.sin(2 * Math.PI * 200 * i / 8000)), i * 2);
const run = (factor, chunk) => {
  const s = new VoiceSpeedUp(factor), parts = [];
  for (let i = 0; i < tone.length; i += chunk) parts.push(s.process(tone.subarray(i, i + chunk)));
  parts.push(s.flush()); return Buffer.concat(parts);
};
test("defaults and bounds", () => { assert.equal(clampVoiceSpeed(undefined), 1.08); assert.equal(clampVoiceSpeed("bad"), 1.08); assert.equal(clampVoiceSpeed(9), 1.4); assert.equal(clampVoiceSpeed(0), 1); });
test("factor 1 is bit exact", () => assert.deepEqual(run(1, 321), tone));
test("WSOLA duration and packet independence including odd offsets", () => {
  for (const f of [1.15, 1.4]) { const a = run(f, 16000); assert.equal(a.length, 2 * Math.ceil(8000 / f)); assert.deepEqual(run(f, 321), a); }
});
test("WSOLA preserves tone pitch", () => {
  const out = run(1.15, 321); let crossings = 0;
  for (let i = 802; i < out.length - 800; i += 2) if (out.readInt16LE(i - 2) < 0 && out.readInt16LE(i) >= 0) crossings++;
  const hz = crossings / ((out.length - 1600) / 2 / 8000);
  assert.ok(Math.abs(hz - 200) < 8, String(hz));
});
test("short reply retained, flush idempotent, reset drops interrupted audio", () => {
  const s = new VoiceSpeedUp(); s.process(tone.subarray(0, 100)); assert.ok(s.flush().length > 0); assert.equal(s.flush().length, 0); s.process(tone.subarray(0, 100)); s.reset(); assert.equal(s.flush().length, 0);
});
test("mu-law silence and roundtrip", () => { assert.deepEqual(encodeMulaw(Buffer.alloc(320)), Buffer.alloc(160, 255)); assert.deepEqual(decodeMulaw(Buffer.alloc(160, 255)), Buffer.alloc(320)); const data = encodeMulaw(tone); assert.deepEqual(encodeMulaw(decodeMulaw(data)), data); });
