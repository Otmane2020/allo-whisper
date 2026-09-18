const SECRET_KEYS = [
  "OVH_SIP_PASSWORD",
  "DEEPGRAM_API_KEY",
  "OPENROUTER_API_KEY",
  "VOICE_GATEWAY_SECRET",
  "ARI_PASSWORD",
  "AMI_PASSWORD",
];

// Tout message de journal passe par redact() : un secret présent dans
// l'environnement ne peut jamais apparaître dans les logs, même par accident.
export function redact(value) {
  let out = String(value);
  for (const key of SECRET_KEYS) {
    const secret = process.env[key];
    if (secret) {
      out = out.split(secret).join("***");
      out = out.split(JSON.stringify(secret).slice(1, -1)).join("***");
    }
  }
  return out;
}

function write(level, message, meta) {
  const entry = { ts: new Date().toISOString(), level, msg: redact(message) };
  if (meta !== undefined) entry.meta = meta;
  console.log(redact(JSON.stringify(entry)));
}

export const info = (message, meta) => write("info", message, meta);
export const warn = (message, meta) => write("warn", message, meta);
export const error = (message, meta) => write("error", message, meta);
