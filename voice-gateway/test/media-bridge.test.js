import assert from "node:assert/strict";
import { test } from "node:test";
import { RtpBridge } from "../src/media-bridge.js";
test("greeting waits for answer; G711 packets and partial audio preserved", () => {
  const b = new RtpBridge({ host: "127.0.0.1", port: 0 }); const packets = [];
  b.socket.send = packet => packets.push(packet);
  b.setRemote("127.0.0.1", 10000); b.pauseOutput(); b.pushAudio(Buffer.alloc(200, 42));
  b.tick(); assert.equal(packets.length, 0); b.resumeOutput(); b.tick();
  // Tampon de gigue : moins de 120 ms en file → silence tant que la réplique n'est pas terminée.
  assert.equal(packets[0][1], 0); assert.equal(packets[0].length, 172); assert.equal(packets[0][12], 255);
  b.flushAudio(); b.tick(); assert.equal(packets[1][12], 42);
  b.tick(); assert.equal(packets[2][12], 42); assert.equal(packets[2][171], 255);
  b.reset(); assert.equal(b.remote, null); assert.equal(b.queue.length, 0); b.close();
});

test("jitter buffer attend 120 ms puis joue sans trou", () => {
  const b = new RtpBridge({ host: "127.0.0.1", port: 0 }); const packets = [];
  b.socket.send = packet => packets.push(packet); b.setRemote("127.0.0.1", 10000);
  b.pushAudio(Buffer.alloc(160 * 5, 7)); b.tick(); assert.equal(packets[0][12], 255);
  b.pushAudio(Buffer.alloc(160 * 3, 7));
  for (let i = 0; i < 7; i++) b.tick();
  assert.ok(packets.slice(1).every(p => p[12] === 7)); b.close();
});
