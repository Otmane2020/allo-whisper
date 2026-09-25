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
  const engine = "deepgram";
  return {
    voiceEngine: engine,
    deepgramSttModel: env.DEEPGRAM_STT_MODEL || "nova-3",
    deepgramTtsModel: env.DEEPGRAM_TTS_MODEL || null,
    deepgramLanguage: env.DEEPGRAM_LANGUAGE || "fr",
    ttsProvider: env.TTS_PROVIDER || "deepgram",
    ttsSpeed: env.TTS_SPEED ? Number(env.TTS_SPEED) : undefined,
    elevenLabsApiKey: env.ELEVENLABS_API_KEY || null,
    elevenLabsVoiceId: env.ELEVENLABS_VOICE_ID || null,
    elevenLabsModelId: env.ELEVENLABS_MODEL_ID || "eleven_turbo_v2_5",
    openrouterApiKey: env.OPENROUTER_API_KEY,
    openrouterPrimaryModel: env.OPENROUTER_PRIMARY_MODEL,
    openrouterFallbackModel: env.OPENROUTER_FALLBACK_MODEL,
    openrouterTimeoutMs: Math.max(500, Math.min(10000, Number(env.OPENROUTER_TIMEOUT_MS) || 3500)),
    ovhSipUsername: env.OVH_SIP_USERNAME,
    ovhPhoneNumber: env.OVH_PHONE_NUMBER || env.OVH_SIP_USERNAME,
    ovhSipServer: env.OVH_SIP_SERVER,
    publicIp: env.PUBLIC_IP || null,
    // Activé uniquement après validation du certificat TLS + endpoint WSS
    // par le déploiement WebRTC. Pas de faux "ready" basé sur l'IP seule.
    webrtcWssUrl: env.WEBRTC_WSS_URL || null,
    deepgramApiKey: env.DEEPGRAM_API_KEY,
    // The historical Lovable hostname redirects across origins. fetch drops
    // Authorization on that redirect, so gateway-only endpoints return 401.
    alloClientUrl: env.ALLOCLIENT_API_URL.replace(/\/+$/, "").replace(
      /^https:\/\/allo-whisper\.lovable\.app$/,
      "https://alloclient.fr",
    ),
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
    // SHA Git injecté au build Docker (ARG BUILD_COMMIT) par le déploiement OVH.
    buildCommit: env.BUILD_COMMIT || "unknown",
    heartbeatSeconds: Number(env.HEARTBEAT_SECONDS ?? 60),
  };
}
