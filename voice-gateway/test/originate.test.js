import assert from "node:assert/strict";
import { test } from "node:test";

import { startHealthServer } from "../src/health.js";
import { normalizePhone } from "../src/phone.js";

const start = (opts) =>
  new Promise((resolve) => {
    const server = startHealthServer({ port: 0, ...opts });
    server.on("listening", () => resolve({ server, port: server.address().port }));
  });

test("health : /originate refuse sans secret", async () => {
  const { server, port } = await start({ getStatus: () => ({ ok: true }), onOriginate: async () => ({}), secret: "s3cret" });
  const res = await fetch(`http://127.0.0.1:${port}/originate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to: "0712345678" }),
  });
  assert.equal(res.status, 401);
  server.close();
});

test("health : /originate accepte avec le bon secret et transmet le corps", async () => {
  let received = null;
  const { server, port } = await start({
    getStatus: () => ({ ok: true }),
    onOriginate: async (body) => {
      received = body;
      return { to: normalizePhone(body.to) };
    },
    secret: "s3cret",
  });
  const res = await fetch(`http://127.0.0.1:${port}/originate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer s3cret" },
    body: JSON.stringify({ to: "0712345678" }),
  });
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.to, "+33712345678");
  assert.deepEqual(received, { to: "0712345678" });
  server.close();
});

test("health : /originate renvoie 502 quand l'origination échoue", async () => {
  const { server, port } = await start({
    getStatus: () => ({ ok: true }),
    onOriginate: async () => {
      throw new Error("Un appel est déjà en cours");
    },
    secret: "s3cret",
  });
  const res = await fetch(`http://127.0.0.1:${port}/originate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer s3cret" },
    body: JSON.stringify({ to: "0712345678" }),
  });
  assert.equal(res.status, 502);
  const payload = await res.json();
  assert.match(payload.message, /déjà en cours/);
  server.close();
});

test("health : /originate renvoie 400 sur JSON invalide", async () => {
  const { server, port } = await start({ getStatus: () => ({ ok: true }), onOriginate: async () => ({}), secret: "s3cret" });
  const res = await fetch(`http://127.0.0.1:${port}/originate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer s3cret" },
    body: "{pas du json",
  });
  assert.equal(res.status, 400);
  server.close();
});

test("health : /health fonctionne toujours et /originate en GET donne 404", async () => {
  const { server, port } = await start({ getStatus: () => ({ ok: true, uptime_seconds: 5 }), onOriginate: async () => ({}), secret: "s3cret" });
  const health = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).uptime_seconds, 5);
  const get = await fetch(`http://127.0.0.1:${port}/originate`);
  assert.equal(get.status, 404);
  server.close();
});
