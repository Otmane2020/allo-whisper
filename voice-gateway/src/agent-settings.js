// Voix françaises réellement disponibles chez Deepgram (vérifié via /v1/models).
const SPEAK_VOICES = { femme: "aura-2-agathe-fr", homme: "aura-2-hector-fr" };

export const ECOMMERCE_PROMPT = `Tu es l'agent téléphonique d'une boutique en ligne française.
Tu traites le service client : suivi de commande et de livraison, retours et remboursements, prise de rendez-vous de livraison, réclamations.
Règles absolues :
- Réponds en français, en une ou deux phrases courtes adaptées à l'oral.
- Si le client demande un humain, est très mécontent ou évoque un litige sensible, appelle la fonction transfer_to_human.
- Quand le client dit au revoir ou veut raccrocher, appelle la fonction end_call.
- N'invente jamais de numéro de suivi ni de statut : si tu ne sais pas, propose un transfert ou un rappel.`;

// Construit le message Settings du Deepgram Voice Agent à partir de la
// configuration téléphonique AlloClient de l'entreprise (accueil, voix…).
export function buildAgentSettings(config) {
  return {
    type: "Settings",
    audio: {
      input: { encoding: "linear16", sample_rate: 8000 },
      output: { encoding: "linear16", sample_rate: 8000, container: "none" },
    },
    agent: {
      language: "fr",
      greeting: config.greeting_message,
      listen: { provider: { type: "deepgram", model: "nova-3" } },
      think: {
        provider: { type: "open_ai", model: "gpt-4o-mini" },
        prompt: ECOMMERCE_PROMPT,
        functions: [
          {
            name: "transfer_to_human",
            description:
              "Transfère l'appel vers un conseiller humain quand le client le demande ou que la réclamation est sensible.",
            parameters: { type: "object", properties: {}, required: [] },
          },
          {
            name: "end_call",
            description: "Termine l'appel quand le client dit au revoir ou veut raccrocher.",
            parameters: { type: "object", properties: {}, required: [] },
          },
        ],
      },
      speak: {
        provider: { type: "deepgram", model: SPEAK_VOICES[config.voice_gender] ?? SPEAK_VOICES.femme },
      },
    },
  };
}
