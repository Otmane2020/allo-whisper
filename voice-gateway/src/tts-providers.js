// TTS configuration for Deepgram Voice Agent.
//
// Deepgram remains the realtime orchestrator. Speech can be synthesized by
// Deepgram Aura or by ElevenLabs through Deepgram's BYO TTS endpoint.
// No audio speed-up is applied in the gateway after synthesis.

export const SPEAK_VOICES = { femme: "aura-2-agathe-fr", homme: "aura-2-hector-fr" };

function clampDeepgramSpeed(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value === 1) return null;
  return Math.max(0.7, Math.min(1.5, value));
}

export function buildSpeakConfig({
  voiceGender,
  speed,
  provider = "deepgram",
  elevenLabsApiKey,
  elevenLabsVoiceId,
  elevenLabsModelId = "eleven_turbo_v2_5",
  languageCode = "fr",
} = {}) {
  if (provider === "eleven_labs") {
    if (!elevenLabsApiKey || !elevenLabsVoiceId) {
      throw new Error("ElevenLabs TTS sélectionné mais ELEVENLABS_API_KEY ou ELEVENLABS_VOICE_ID manque");
    }
    return {
      provider: {
        type: "eleven_labs",
        model_id: elevenLabsModelId,
        language_code: languageCode,
      },
      endpoint: {
        url: `wss://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenLabsVoiceId)}/multi-stream-input`,
        headers: { "xi-api-key": elevenLabsApiKey },
      },
    };
  }

  const model = SPEAK_VOICES[voiceGender] ?? SPEAK_VOICES.femme;
  // Aura voices use Deepgram Voice Agent Speak v1. Keep French on native
  // prosody: Aura speed controls are not enabled for French in the public
  // voice-control matrix, and sending speed caused FAILED_TO_SPEAK in prod.
  const deepgramProvider = { type: "deepgram", version: "v1", model };
  const baseLanguage = String(languageCode || "").toLowerCase().split("-")[0];
  if (baseLanguage === "en" || baseLanguage === "es") {
    const nativeSpeed = clampDeepgramSpeed(speed);
    if (nativeSpeed !== null) deepgramProvider.speed = nativeSpeed;
  }
  return { provider: deepgramProvider };
}
