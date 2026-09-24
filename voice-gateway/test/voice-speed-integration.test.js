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
test("la voix Aura conserve son débit natif pour éviter les déformations", () => {
  const { callbacks, chunks } = fixture({ speech_rate: 1 });
  callbacks.audio(Buffer.alloc(160, 255));
  assert.equal(Buffer.concat(chunks).length, 160);
});
test("un fragment court est transmis immédiatement sans tampon WSOLA", () => {
  const { callbacks, chunks } = fixture(); callbacks.audio(Buffer.alloc(100)); assert.equal(chunks.length, 1); callbacks.audioDone(); assert.equal(chunks[0].length, 100);
});
test("une interruption vide immédiatement l'audio après l'accueil", () => {
  const { callbacks, chunks } = fixture();
  callbacks.audio(Buffer.alloc(100));
  // Le premier accueil est protégé ; le barge-in devient actif juste après.
  callbacks.audioDone();
  const sessionReady = Promise.resolve().then(() => {
    // audioDone libère greetingPlaybackActive dans une micro-tâche.
    callbacks.audio(Buffer.alloc(100));
    callbacks.agentStartedSpeaking?.();
    callbacks.speechStarted();
    assert.equal(chunks.length, 0);
  });
  return sessionReady;
});
