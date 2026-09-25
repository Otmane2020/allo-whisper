import http from "node:http";
import { timingSafeEqual } from "node:crypto";
const authorized = (header, secret) => {
  if (!secret || typeof header !== "string") return false;
  const a = Buffer.from(header),
    b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
};

const json = (res, status, payload) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let raw = "";
    let oversized = false;
    req.on("data", (chunk) => {
      if (oversized) return;
      raw += chunk;
      if (raw.length > 10_000) {
        oversized = true;
        raw = "";
        reject(new Error("Corps de requête trop volumineux"));
      }
    });
    req.on("end", () => {
      if (oversized) return;
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("JSON invalide"));
      }
    });
    req.on("error", reject);
  });

/**
 * Endpoint /health : état technique de la passerelle (Asterisk, enregistrement
 * téléphonique, Deepgram, appels en cours). Aucun secret n'y figure.
 *
 * Endpoint /originate (POST, protégé par VOICE_GATEWAY_SECRET) : demande à
 * Asterisk d'appeler un numéro via la ligne téléphonique, puis de brancher l'appel sur
 * l'agent IA comme un appel entrant. Utilisé par le bouton « Être rappelé »
 * du tableau de bord AlloClient.
 */
export function startHealthServer({
  port,
  getStatus,
  onOriginate,
  onPrepareOperatorAudio,
  onPrepareOperatorAudioForUser,
  onGetOperatorConfig,
  onMonitorProspect,
  onSyncCarrierRouting,
  getDiagnostics,
  secret,
}) {
  const requests = new Map();
  const server = http.createServer(async (req, res) => {
    if (req.url === "/diagnostics" && req.method === "GET" && getDiagnostics) {
      if (!authorized(req.headers.authorization, secret)) {
        json(res, 401, { ok: false });
        return;
      }
      json(res, 200, { ok: true, last_call: getDiagnostics() });
      return;
    }
    if (req.url === "/health" && req.method === "GET") {
      json(res, 200, getStatus());
      return;
    }
    if (
      req.url === "/sync-carrier-routing" &&
      req.method === "POST" &&
      onSyncCarrierRouting
    ) {
      if (!authorized(req.headers.authorization, secret)) {
        json(res, 401, { ok: false, message: "Secret invalide" });
        return;
      }
      try {
        const result = await onSyncCarrierRouting();
        json(res, 200, { ok: true, ...result });
      } catch (err) {
        json(res, 502, {
          ok: false,
          message: err instanceof Error ? err.message : "Synchronisation OVH impossible",
        });
      }
      return;
    }
    if (req.url === "/operator-config" && req.method === "POST" && onGetOperatorConfig) {
      try {
        const result = await onGetOperatorConfig(req);
        json(res, 200, { ok: true, ...result });
      } catch (err) {
        json(res, 401, {
          ok: false,
          message: err instanceof Error ? err.message : "Accès opérateur refusé",
        });
      }
      return;
    }
    if (req.url === "/operator-monitor" && req.method === "POST" && onMonitorProspect) {
      let body;
      try {
        body = await readBody(req);
      } catch (err) {
        json(res, 400, { ok: false, message: err.message });
        return;
      }
      try {
        const result = await onMonitorProspect(req, body);
        json(res, 200, { ok: true, ...result });
      } catch (err) {
        json(res, 401, {
          ok: false,
          message: err instanceof Error ? err.message : "Écoute opérateur refusée",
        });
      }
      return;
    }

    if (
      req.url === "/operator-prepare-audio" &&
      req.method === "POST" &&
      onPrepareOperatorAudioForUser
    ) {
      try {
        const result = await onPrepareOperatorAudioForUser(req);
        json(res, 200, { ok: true, ...result });
      } catch (err) {
        json(res, 401, {
          ok: false,
          message: err instanceof Error ? err.message : "Accès opérateur refusé",
        });
      }
      return;
    }
    if (req.url === "/prepare-operator-audio" && req.method === "POST" && onPrepareOperatorAudio) {
      if (!authorized(req.headers.authorization, secret)) {
        json(res, 401, { ok: false, message: "Secret invalide" });
        return;
      }
      let body;
      try {
        body = await readBody(req);
      } catch (err) {
        json(res, 400, { ok: false, message: err.message });
        return;
      }
      try {
        const result = await onPrepareOperatorAudio(body);
        json(res, 200, { ok: true, ...result });
      } catch (err) {
        json(res, 502, { ok: false, message: err.message });
      }
      return;
    }
    if (req.url === "/originate" && req.method === "POST" && onOriginate) {
      if (!authorized(req.headers.authorization, secret)) {
        json(res, 401, { ok: false, message: "Secret invalide" });
        return;
      }
      const now = Date.now();
      for (const [key, value] of requests) if (now - value.at > 60000) requests.delete(key);
      const key = req.socket.remoteAddress;
      const bucket = requests.get(key) || { at: now, count: 0 };
      requests.set(key, bucket);
      if (++bucket.count > 5) {
        json(res, 429, { ok: false, message: "Limite de rappels atteinte" });
        return;
      }
      let body;
      try {
        body = await readBody(req);
      } catch (err) {
        json(res, 400, { ok: false, message: err.message });
        return;
      }
      try {
        const result = await onOriginate(body);
        json(res, 200, { ok: true, ...result });
      } catch (err) {
        json(res, 502, { ok: false, message: err.message });
      }
      return;
    }
    json(res, 404, { ok: false });
  });
  server.listen(port, "0.0.0.0");
  return server;
}
