// Petite abstraction pour la voix (TTS) de l'agent vocal.
//
// Deepgram Aura-2 est le seul fournisseur pris en charge : il ne propose que
// 2 voix françaises (vérifié via /v1/models) et n'expose aucun paramètre de
// prosodie/énergie dans `agent.speak.provider` au-delà de `model` (pas de
// champ `temp`/`style` documenté pour Aura-2). L'énergie souhaitée continue
// donc d'agir uniquement via le prompt LLM (section "VOIX ET ÉNERGIE" de
// ECOMMERCE_PROMPT), pas via un réglage acoustique.

// Voix françaises réellement disponibles chez Deepgram (vérifié via /v1/models).
export const SPEAK_VOICES = { femme: "aura-2-agathe-fr", homme: "aura-2-hector-fr" };

// Construit l'objet `agent.speak` du message Settings de l'API Deepgram
// Voice Agent.
//
// - voiceGender: "femme" | "homme" (réglage voix existant du business).
export function buildSpeakConfig({ voiceGender } = {}) {
  const model = SPEAK_VOICES[voiceGender] ?? SPEAK_VOICES.femme;
  return { provider: { type: "deepgram", model } };
}
