const REQUIRED = [
  "OVH_SIP_USERNAME",
  "OVH_SIP_PASSWORD",
  "OVH_SIP_SERVER",
  "DEEPGRAM_API_KEY",
  "ALLOCLIENT_API_URL",
  "VOICE_GATEWAY_SECRET",
];

// Le mot de passe SIP n'est volontairement pas recopié dans l'objet retourné :
// il reste dans l'environnement du conteneur Asterisk et ne doit jamais
// apparaître dans les journaux de la passerelle.
export function loadConfig(env = process.env) {
  const missing = REQUIRED.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Variables d'environnement manquantes : ${missing.join(", ")}`);
  }
  const engine = env.VOICE_ENGINE || "deepgram";
  if (!["deepgram", "openrouter"].includes(engine)) throw new Error("VOICE_ENGINE invalide");
  if (
    engine === "openrouter" &&
    (!env.OPENROUTER_API_KEY || !env.OPENROUTER_PRIMARY_MODEL || !env.OPENROUTER_FALLBACK_MODEL)
  )
    throw new Error("Configuration OpenRouter manquante : clé et modèles requis sur le VPS");
  return {
    voiceEngine: engine,
    deepgramSttModel: env.DEEPGRAM_STT_MODEL || "nova-3",
    deepgramTtsModel: env.DEEPGRAM_TTS_MODEL || null,
    deepgramLanguage: env.DEEPGRAM_LANGUAGE || "fr",
    openrouterApiKey: env.OPENROUTER_API_KEY,
    openrouterPrimaryModel: env.OPENROUTER_PRIMARY_MODEL,
    openrouterFallbackModel: env.OPENROUTER_FALLBACK_MODEL,
    openrouterTimeoutMs: Math.max(500, Math.min(10000, Number(env.OPENROUTER_TIMEOUT_MS) || 3500)),
    ovhSipUsername: env.OVH_SIP_USERNAME,
    ovhPhoneNumber: env.OVH_PHONE_NUMBER || env.OVH_SIP_USERNAME,
    ovhSipServer: env.OVH_SIP_SERVER,
    deepgramApiKey: env.DEEPGRAM_API_KEY,
    // Optionnel : active le chemin TTS ElevenLabs (best-effort, cf.
    // voice-gateway/src/tts-providers.js) uniquement pour les businesses
    // qui l'ont explicitement configuré. Absent par défaut : la passerelle
    // reste sur Deepgram Aura-2 sans jamais planter ni changer de
    // comportement.
    elevenLabsApiKey: env.ELEVENLABS_API_KEY || null,
    // Respect the exact application URL configured on the server. Rewriting the
    // hostname here can silently break authenticated callbacks and heartbeats.
    alloClientUrl: env.ALLOCLIENT_API_URL.replace(/\/+$/, ""),
    gatewaySecret: env.VOICE_GATEWAY_SECRET,
    ari: {
      url: env.ASTERISK_ARI_URL ?? "http://127.0.0.1:8088/ari",
      wsUrl: env.ASTERISK_ARI_WS_URL ?? "ws://127.0.0.1:8088/ari/events",
      user: env.ARI_USER ?? "alloclient",
      password: env.ARI_PASSWORD ?? "",
      app: "alloclient",
    },
    ami: {
      host: env.AMI_HOST ?? "127.0.0.1",
      port: Number(env.AMI_PORT ?? 5038),
      user: env.AMI_USER ?? "alloclient",
      password: env.AMI_PASSWORD ?? "",
    },
    rtp: { host: env.RTP_HOST ?? "127.0.0.1", port: Number(env.RTP_PORT ?? 20002) },
    soundsDir: env.SOUNDS_DIR ?? "/sounds",
    healthPort: Number(env.HEALTH_PORT ?? 3000),
    heartbeatSeconds: Number(env.HEARTBEAT_SECONDS ?? 60),
  };
}
