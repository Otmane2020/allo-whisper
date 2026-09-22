// Petite abstraction pour la voix (TTS) de l'agent vocal.
//
// Deepgram Aura-2 est le seul fournisseur pris en charge : il ne propose que
// 2 voix françaises (vérifié via /v1/models). `speed` (0.7–1.5) est un champ
// natif de `agent.speak.provider`, vérifié en direct contre l'API Voice
// Agent (SettingsApplied) : préférer ce réglage à un post-traitement audio
// (WSOLA…) qui déforme le son, surtout au-delà de 1,2×.

// Voix françaises réellement disponibles chez Deepgram (vérifié via /v1/models).
export const SPEAK_VOICES = { femme: "aura-2-agathe-fr", homme: "aura-2-hector-fr" };

// Construit l'objet `agent.speak` du message Settings de l'API Deepgram
// Voice Agent.
//
// - voiceGender: "femme" | "homme" (réglage voix existant du business).
// - speed: 0.7–1.5, omis pour garder le débit natif (1.0).
export function buildSpeakConfig({ voiceGender, speed } = {}) {
  const model = SPEAK_VOICES[voiceGender] ?? SPEAK_VOICES.femme;
  const provider = { type: "deepgram", model };
  if (typeof speed === "number" && speed !== 1) {
    provider.speed = Math.max(0.7, Math.min(1.5, speed));
  }
  return { provider };
}
