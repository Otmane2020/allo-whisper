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

export function decodeMulaw(u) {
  return decodeSample(u);
}

export function encodeMulaw(sample) {
  return encodeSample(sample);
}

// Per-reply resampler state. Keeping the fractional read position and the last
// sample of the previous chunk makes the interpolation continuous across
// Deepgram audio chunks (no click at chunk boundaries, exact long-run ratio).
export function createMulawSpeedState() {
  return { pos: 0, prev: null };
}

export function speedUpMulaw(input, speed = 1, state = null) {
  const rate = Number(speed);
  if (!Buffer.isBuffer(input) || input.length < 2 || !Number.isFinite(rate) || rate <= 1.001) return input;
  if (!state) {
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
  const n = input.length;
  const at = (i) => (i < 0 ? (state.prev ?? decodeSample(input[0])) : decodeSample(input[i]));
  const out = [];
  let pos = state.pos;
  while (pos < n - 1) {
    const a = Math.floor(pos);
    const frac = pos - a;
    const sa = at(a);
    out.push(frac === 0 ? input[a] ?? encodeSample(sa) : encodeSample(sa + (at(a + 1) - sa) * frac));
    pos += rate;
  }
  state.pos = pos - n;
  state.prev = decodeSample(input[n - 1]);
  return Buffer.from(out);
}


const TEMPO_SYNTH_HOP = 160; // 20 ms output at 8 kHz.
const TEMPO_OVERLAP = 80; // 10 ms crossfade.
const TEMPO_FRAME = TEMPO_SYNTH_HOP + TEMPO_OVERLAP;
const TEMPO_SEARCH = 40; // ±5 ms waveform alignment search.

export function createMulawTempoState(speed = 1.2) {
  return {
    speed: Number(speed) || 1.2,
    samples: [],
    expected: 0,
    prevTail: null,
    totalInput: 0,
    totalOutput: 0,
  };
}

function correlation(a, samples, start) {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < TEMPO_OVERLAP; i++) {
    const x = a[i] ?? 0;
    const y = samples[start + i] ?? 0;
    dot += x * y;
    aa += x * x;
    bb += y * y;
  }
  if (!aa || !bb) return dot;
  return dot / Math.sqrt(aa * bb);
}

function processTempoFrames(state) {
  const output = [];
  const hopIn = Math.max(TEMPO_SYNTH_HOP + 1, Math.round(TEMPO_SYNTH_HOP * state.speed));

  if (!state.prevTail) {
    if (state.samples.length < TEMPO_FRAME) return output;
    const frame = state.samples.slice(0, TEMPO_FRAME);
    output.push(...frame.slice(0, TEMPO_SYNTH_HOP));
    state.prevTail = frame.slice(TEMPO_SYNTH_HOP, TEMPO_FRAME);
    state.expected = hopIn;
  }

  while (state.samples.length >= state.expected + TEMPO_FRAME) {
    const minStart = Math.max(0, state.expected - TEMPO_SEARCH);
    const maxStart = Math.min(state.samples.length - TEMPO_FRAME, state.expected + TEMPO_SEARCH);
    let bestStart = minStart;
    let bestScore = -Infinity;
    for (let start = minStart; start <= maxStart; start += 2) {
      const score = correlation(state.prevTail, state.samples, start);
      if (score > bestScore) {
        bestScore = score;
        bestStart = start;
      }
    }

    const frame = state.samples.slice(bestStart, bestStart + TEMPO_FRAME);
    for (let i = 0; i < TEMPO_OVERLAP; i++) {
      const w = (i + 1) / (TEMPO_OVERLAP + 1);
      output.push(state.prevTail[i] * (1 - w) + frame[i] * w);
    }
    output.push(...frame.slice(TEMPO_OVERLAP, TEMPO_SYNTH_HOP));
    state.prevTail = frame.slice(TEMPO_SYNTH_HOP, TEMPO_FRAME);
    // Keep a fixed global time-compression ratio. The local alignment search
    // may move the chosen frame a few samples, but must never accumulate drift.
    state.expected += hopIn;

    // Keep the streaming buffer bounded while preserving enough samples for
    // the next alignment search.
    if (state.expected > 4096) {
      const drop = state.expected - 512;
      state.samples = state.samples.slice(drop);
      state.expected -= drop;
    }
  }
  return output;
}

function encodePcmBuffer(samples) {
  const out = Buffer.allocUnsafe(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = encodeSample(samples[i]);
  return out;
}

// WSOLA-like time compression: duration changes, pitch stays approximately
// constant because we overlap/crossfade waveform periods instead of resampling.
export function tempoMulaw(input, speed = 1.2, state = null) {
  const rate = Number(speed);
  if (!Buffer.isBuffer(input) || !input.length || !Number.isFinite(rate) || rate <= 1.001) return input;
  const s = state ?? createMulawTempoState(rate);
  if (Math.abs(s.speed - rate) > 0.001) throw new Error("Tempo state speed mismatch");
  for (const value of input) s.samples.push(decodeSample(value));
  s.totalInput += input.length;
  const pcm = processTempoFrames(s);
  s.totalOutput += pcm.length;
  return encodePcmBuffer(pcm);
}

export function flushMulawTempo(state) {
  if (!state || state.speed <= 1.001) return Buffer.alloc(0);
  const target = Math.max(0, Math.floor(state.totalInput / state.speed));
  if (state.totalOutput >= target) {
    Object.assign(state, createMulawTempoState(state.speed));
    return Buffer.alloc(0);
  }

  // Padding is processing-only and does not count toward target duration.
  state.samples.push(...Array(TEMPO_FRAME * 3).fill(0));
  const pcm = processTempoFrames(state);
  const needed = Math.max(0, target - state.totalOutput);
  const trimmed = pcm.slice(0, needed);
  state.totalOutput += trimmed.length;
  Object.assign(state, createMulawTempoState(state.speed));
  return encodePcmBuffer(trimmed);
}
