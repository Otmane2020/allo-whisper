import http from "node:http";

/**
 * Endpoint /health : état technique de la passerelle (Asterisk, enregistrement
 * OVH, Deepgram, appels en cours). Aucun secret n'y figure.
 */
export function startHealthServer({ port, getStatus }) {
  const server = http.createServer((req, res) => {
    if (req.url !== "/health") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(getStatus()));
  });
  server.listen(port, "0.0.0.0");
  return server;
}
