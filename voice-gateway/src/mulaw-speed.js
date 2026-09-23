// Lightweight real-time G.711 mu-law playback speed-up.
// This intentionally changes pitch slightly; it avoids unsupported Deepgram
// French Aura speed controls while keeping the Voice Agent pipeline native.
const BIAS = 0x84;
const CLIP = 32635;

function decodeSample(u) {
  u = (~u) & 0xff;
  const sign = u & 0x80;
  const exponent = (u >> 4) & 0x07;
  const mantissa = u & 0x0f;
  let sample = ((mantissa << 3) + BIAS) << exponent;
  sample -= BIAS;
  return sign ? -sample : sample;
}

function encodeSample(sample) {
  let pcm = Math.max(-CLIP, Math.min(CLIP, Math.round(sample)));
  const sign = pcm < 0 ? 0x80 : 0;
  if (pcm < 0) pcm = -pcm;
  pcm += BIAS;
  let exponent = 7;
  for (let mask = 0x4000; exponent > 0 && !(pcm & mask); exponent--, mask >>= 1) {}
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return (~(sign | (exponent << 4) | mantissa)) & 0xff;
}

export function speedUpMulaw(input, speed = 1) {
  const rate = Number(speed);
  if (!Buffer.isBuffer(input) || input.length < 2 || !Number.isFinite(rate) || rate <= 1.001) return input;
  const outLen = Math.max(1, Math.floor(input.length / rate));
  const out = Buffer.allocUnsafe(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * rate;
    const a = Math.floor(pos);
    const b = Math.min(input.length - 1, a + 1);
    const frac = pos - a;
    const sa = decodeSample(input[a]);
    const sb = decodeSample(input[b]);
    out[i] = encodeSample(sa + (sb - sa) * frac);
  }
  return out;
}
