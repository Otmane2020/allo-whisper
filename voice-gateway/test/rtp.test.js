import assert from "node:assert/strict";
import { test } from "node:test";

import { decodeRtp, encodeRtp } from "../src/rtp.js";

test("encodeRtp puis decodeRtp restaure les champs et la charge", () => {
  const payload = Buffer.alloc(320, 7);
  const packet = encodeRtp({ payloadType: 96, sequenceNumber: 42, timestamp: 1600, ssrc: 0x1234, payload });
  assert.equal(packet.length, 12 + 320);
  const decoded = decodeRtp(packet);
  assert.equal(decoded.payloadType, 96);
  assert.equal(decoded.sequenceNumber, 42);
  assert.equal(decoded.timestamp, 1600);
  assert.equal(decoded.ssrc, 0x1234);
  assert.deepEqual(decoded.payload, payload);
});

test("decodeRtp rejette un paquet non RTP", () => {
  assert.equal(decodeRtp(Buffer.from("toto")), null);
  assert.equal(decodeRtp(Buffer.alloc(12, 0xff)), null);
});

test("decodeRtp rejette un paquet tronqué", () => {
  assert.equal(decodeRtp(Buffer.alloc(5, 0x80)), null);
});
