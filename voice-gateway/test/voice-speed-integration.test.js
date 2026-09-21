import assert from "node:assert/strict";
import { test } from "node:test";
import { CallSession } from "../src/call.js";
function fixture(config = {}) {
  const callbacks = {}, chunks = [];
  const session = new CallSession({ ari: {}, cfg: {}, rtp: { pushAudio: b => chunks.push(b), clearAudio: () => chunks.splice(0), flushAudio: () => {} }, channel: { id: "test" }, calledNumber: "test", state: {} });
  session.dg = { on: (name, fn) => { callbacks[name] = fn; } };
  session.config = config;
  session.wireDeepgram("test");
  return { callbacks, chunks };
}
test("tous les appels utilisent le débit énergique 1,3×", () => {
  const { callbacks, chunks } = fixture({ speech_rate: 1 });
  callbacks.audio(Buffer.alloc(160, 255));
  assert.ok(Buffer.concat(chunks).length < 160);
});
test("audioDone flushes a short reply into RTP", () => {
  const { callbacks, chunks } = fixture(); callbacks.audio(Buffer.alloc(100)); assert.equal(chunks.length, 0); callbacks.audioDone(); assert.ok(chunks[0].length > 0);
});
test("interruption resets WSOLA before the next reply", () => {
  const { callbacks, chunks } = fixture(); callbacks.audio(Buffer.alloc(100)); callbacks.speechStarted(); callbacks.audioDone(); assert.equal(chunks.length, 0);
});
