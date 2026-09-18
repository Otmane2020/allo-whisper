import assert from "node:assert/strict";
import { test } from "node:test";
import { RtpBridge } from "../src/media-bridge.js";
test("greeting waits for answer; G711 packets and partial audio preserved", () => {
  const b = new RtpBridge({ host: "127.0.0.1", port: 0 }); const packets = [];
  b.socket.send = packet => packets.push(packet);
  b.setRemote("127.0.0.1", 10000); b.pauseOutput(); b.pushAudio(Buffer.alloc(200, 42));
  b.tick(); assert.equal(packets.length, 0); b.resumeOutput(); b.tick();
  assert.equal(packets[0][1], 0); assert.equal(packets[0].length, 172);
  b.flushAudio(); b.tick(); assert.equal(packets[1][12], 42); assert.equal(packets[1][171], 255);
  b.reset(); assert.equal(b.remote, null); assert.equal(b.queue.length, 0); b.close();
});
