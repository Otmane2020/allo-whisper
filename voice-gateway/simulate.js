import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { loadConfig } from "./src/config.js";
import { lookupBusiness, fetchTelephonyConfig, postVoiceEvent } from "./src/alloclient.js";
import { buildAgentSettings } from "./src/agent-settings.js";
import { CascadeSession } from "./src/cascade.js";
import { VOICE_TOOLS, executeVoiceTool } from "./src/tools.js";

// Explicit synthetic call: no SIP originate and no telephone number dialled.
const cfg = loadConfig();
const args = process.argv.slice(2);
const textAt = args.indexOf("--text"),
  audioAt = args.indexOf("--audio");
if (textAt < 0 && audioAt < 0)
  throw new Error(
    "Utilisation : node --env-file=.env simulate.js --text 'question' | --audio fichier.wav",
  );
const businessId = await lookupBusiness(cfg, cfg.ovhPhoneNumber);
if (!businessId) throw new Error("Ligne non rattachée à une entreprise");
const config = await fetchTelephonyConfig(cfg, businessId);
const callId = `simulation-${randomUUID()}`,
  started = Date.now();
if (
  !(await postVoiceEvent(cfg, {
    event: "call_started",
    call_id: callId,
    business_id: businessId,
    from: "simulation",
    to: cfg.ovhPhoneNumber,
    direction: "inbound",
  }))
)
  throw new Error("Historique de simulation indisponible");
const session = new CascadeSession({
  cfg,
  settings: buildAgentSettings(config),
  businessId,
  callId,
  tools: VOICE_TOOLS,
  executeTool: (name, params, signal) =>
    executeVoiceTool(cfg, businessId, callId, name, params, signal),
});
const audio = [];
let events = Promise.resolve(),
  failed = false;
session.on("audio", (chunk) => audio.push(chunk));
session.on("text", (role, content) => {
  events = events.then(() =>
    postVoiceEvent(cfg, {
      event: "message",
      call_id: callId,
      business_id: businessId,
      role: role === "user" ? "caller" : "assistant",
      content,
    }),
  );
});
try {
  let text = args[textAt + 1];
  if (audioAt >= 0) {
    const response = await fetch(
      `https://api.deepgram.com/v1/listen?${new URLSearchParams({ model: cfg.deepgramSttModel, language: cfg.deepgramLanguage })}`,
      {
        method: "POST",
        headers: { Authorization: `Token ${cfg.deepgramApiKey}`, "Content-Type": "audio/wav" },
        body: await readFile(args[audioAt + 1]),
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) throw new Error("Transcription de simulation refusée");
    text = (await response.json()).results?.channels?.[0]?.alternatives?.[0]?.transcript;
  }
  if (!text?.trim()) throw new Error("Transcription vide");
  await session.respond(text);
  await events;
  await writeFile("simulation-response.mulaw", Buffer.concat(audio));
  console.log(
    "Simulation terminée (pas un appel réel). Audio µ-law 8 kHz : simulation-response.mulaw",
  );
} catch {
  failed = true;
  console.error("Simulation échouée : vérifiez les clés, modèles et endpoints privés.");
  process.exitCode = 1;
} finally {
  session.close();
  await events;
  await postVoiceEvent(cfg, {
    event: "call_ended",
    call_id: callId,
    business_id: businessId,
    duration_seconds: Math.round((Date.now() - started) / 1000),
    end_reason: failed ? "simulation_erreur" : "simulation_terminee",
    summary: "Simulation technique sans appel téléphonique.",
  });
}
