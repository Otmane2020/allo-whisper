// Petite abstraction multi-fournisseur pour la voix (TTS) de l'agent vocal.
//
// Deepgram Aura-2 reste le fournisseur par défaut et le seul entièrement
// testé en production. Deepgram Aura-2 ne propose que 2 voix françaises
// (vérifié via /v1/models, cf. commentaire historique) et n'expose aucun
// paramètre de prosodie/énergie dans `agent.speak.provider` au-delà de
// `model` : il n'y a pas de champ `temp`/`style` documenté pour Aura-2.
//
// Recherche effectuée (voir le rapport de la tâche pour le détail complet) :
// la documentation Deepgram (Configure the Voice Agent) et une discussion
// GitHub officielle (deepgram/discussions #1142 "Voice Agent with 3rd
// Party") confirment que `agent.speak.provider.type` accepte d'autres
// valeurs que "deepgram", dont "eleven_labs", pour ne dérouter que l'étage
// TTS vers un autre fournisseur tout en gardant `listen`/`think` sur
// Deepgram. Cependant :
//   - je n'ai pas pu récupérer le schéma JSON exact de ce document depuis ce
//     bac à sable (developers.deepgram.com est bloqué par le proxy réseau) ;
//   - une autre discussion GitHub (discussions #1243) rapporte des erreurs
//     "FAILED_TO_SPEAK" en configurant ElevenLabs comme speak-provider via
//     l'API Agent, donc ce chemin est correct sur le papier mais pas
//     garanti stable.
// => Le chemin ElevenLabs ci-dessous est donc un CHEMIN BEST-EFFORT / NON
// VÉRIFIÉ EN PRODUCTION : il doit être testé avec un vrai compte Deepgram +
// ElevenLabs avant d'être activé pour un client. Il ne s'active jamais tout
// seul (voir `isElevenLabsConfigured`).

// Voix françaises réellement disponibles chez Deepgram (vérifié via /v1/models).
export const SPEAK_VOICES = { femme: "aura-2-agathe-fr", homme: "aura-2-hector-fr" };

// Normalise le "ton" déjà configuré par le commerçant (dashboard "Ton de
// l'agent") en un niveau d'énergie vocale. On réutilise volontairement ce
// champ existant plutôt que d'ajouter un réglage redondant : le commerçant
// ne doit pas configurer deux fois la même intention deux fois.
const TONE_TO_ENERGY = {
  Chaleureux: "chaleureuse",
  Professionnel: "posee",
  Direct: "dynamique",
  Rassurant: "calme",
};
const VALID_ENERGIES = new Set(["calme", "posee", "chaleureuse", "dynamique"]);

export function energyFromTone(tone) {
  return TONE_TO_ENERGY[tone] ?? "chaleureuse";
}

function normalizeEnergy(energy) {
  return VALID_ENERGIES.has(energy) ? energy : "chaleureuse";
}

// Réglages ElevenLabs (voice_settings.stability/style) par niveau d'énergie.
// `style` (0-1) est le curseur le plus proche d'une "énergie" perceptible ;
// `stability` basse rend le rendu plus expressif/variable. Valeurs choisies
// à partir des recommandations générales ElevenLabs (stability 0.3-0.5 pour
// un rendu dynamique/émotionnel, 0.6-0.85 pour un rendu stable/posé) — à
// affiner avec de vrais tests d'écoute avant mise en production.
const ELEVEN_LABS_ENERGY_SETTINGS = {
  calme: { stability: 0.75, style: 0.1 },
  posee: { stability: 0.6, style: 0.2 },
  chaleureuse: { stability: 0.5, style: 0.35 },
  dynamique: { stability: 0.35, style: 0.55 },
};

// N'active jamais ElevenLabs sans configuration explicite et complète :
// clé API côté passerelle + voix ElevenLabs choisie côté business. L'absence
// de l'un ou l'autre doit toujours retomber silencieusement sur Deepgram.
export function isElevenLabsConfigured({ elevenLabsApiKey, elevenLabsVoiceId } = {}) {
  return Boolean(elevenLabsApiKey && elevenLabsVoiceId);
}

// Construit l'objet `agent.speak` du message Settings de l'API Deepgram
// Voice Agent.
//
// - voiceGender: "femme" | "homme" (réglage voix existant du business).
// - energy: "calme" | "posee" | "chaleureuse" | "dynamique" (dérivé du ton
//   configuré par défaut, cf. `energyFromTone`).
// - provider: "deepgram" (défaut) ou "eleven_labs".
// - elevenLabsApiKey / elevenLabsVoiceId: nécessaires pour activer le
//   chemin ElevenLabs ; sans les deux, on reste sur Deepgram quoi qu'il
//   arrive, même si `provider: "eleven_labs"` est demandé.
export function buildSpeakConfig({
  voiceGender,
  energy,
  provider = "deepgram",
  elevenLabsApiKey,
  elevenLabsVoiceId,
} = {}) {
  const model = SPEAK_VOICES[voiceGender] ?? SPEAK_VOICES.femme;
  const useElevenLabs =
    provider === "eleven_labs" && isElevenLabsConfigured({ elevenLabsApiKey, elevenLabsVoiceId });

  if (!useElevenLabs) {
    // Chemin par défaut, entièrement vérifié : Deepgram Aura-2. Aucun
    // paramètre d'énergie n'est envoyé ici car Aura-2 n'en expose pas ;
    // l'énergie configurée continue d'agir via le prompt LLM (section
    // "VOIX ET ÉNERGIE" de ECOMMERCE_PROMPT), inchangée par ce module.
    return { provider: { type: "deepgram", model } };
  }

  const level = normalizeEnergy(energy);
  const voiceSettings = ELEVEN_LABS_ENERGY_SETTINGS[level];
  // NON VÉRIFIÉ CONTRE UN VRAI COMPTE : forme la plus probable d'après la
  // documentation Deepgram "Configure the Voice Agent" (routage du
  // speak-provider vers un tiers) et le format `voice_settings` documenté
  // par ElevenLabs lui-même. À valider avant activation client réelle.
  return {
    provider: {
      type: "eleven_labs",
      voice_id: elevenLabsVoiceId,
      voice_settings: {
        stability: voiceSettings.stability,
        style: voiceSettings.style,
        similarity_boost: 0.75,
        use_speaker_boost: true,
      },
    },
  };
}
