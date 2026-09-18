import http from "node:http";

const json = (res, status, payload) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 10_000) reject(new Error("Corps de requête trop volumineux"));
    });
    req.on("end", () => {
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
 * OVH, Deepgram, appels en cours). Aucun secret n'y figure.
 *
 * Endpoint /originate (POST, protégé par VOICE_GATEWAY_SECRET) : demande à
 * Asterisk d'appeler un numéro via la ligne OVH, puis de brancher l'appel sur
 * l'agent IA comme un appel entrant. Utilisé par le bouton « Être rappelé »
 * du tableau de bord AlloClient.
 */
export function startHealthServer({ port, getStatus, onOriginate, getDiagnostics, secret }) {
  const server = http.createServer(async (req, res) => {
    if (req.url === "/diagnostics" && req.method === "GET" && getDiagnostics) {
      if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
        json(res, 401, { ok: false }); return;
      }
      json(res, 200, { ok: true, last_call: getDiagnostics() }); return;
    }
    if (req.url === "/health" && req.method === "GET") {
      json(res, 200, getStatus());
      return;
    }
    if (req.url === "/originate" && req.method === "POST" && onOriginate) {
      if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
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
