// Streaming WSOLA, PCM signed little-endian, mono 8 kHz.
const HOP = 80, WIN = 160, SEARCH = 32;
export const DEFAULT_VOICE_SPEED = 1.08;
export const MIN_VOICE_SPEED = 1;
export const MAX_VOICE_SPEED = 1.4;
export function clampVoiceSpeed(value) {
  if (value == null || value === "") return DEFAULT_VOICE_SPEED;
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(1, Math.min(1.4, n)) : DEFAULT_VOICE_SPEED;
}
export class VoiceSpeedUp {
  constructor(factor = DEFAULT_VOICE_SPEED) { this.factor = clampVoiceSpeed(factor); this.reset(); }
  reset() { this.input = Buffer.alloc(0); this.position = 0; this.tail = null; this.emitted = 0; }
  process(chunk) {
    if (!Buffer.isBuffer(chunk)) throw TypeError("PCM Buffer attendu");
    if (this.factor === 1) return chunk;
    this.input = Buffer.concat([this.input, chunk]);
    if (this.input.length > 8000 * 2 * 300) throw Error("Replique audio trop longue");
    return this.render(false);
  }
  render(final) {
    const length = this.input.length >> 1;
    const target = Math.ceil(length / this.factor);
    const pieces = [];
    const sample = i => i >= 0 && i < length ? this.input.readInt16LE(i * 2) : 0;
    while (final ? this.emitted < target : Math.round(this.position) + SEARCH + WIN <= length) {
      const nominal = Math.round(this.position);
      let best = nominal;
      if (this.tail) {
        let score = -Infinity;
        for (let candidate = Math.max(0, nominal - SEARCH); candidate <= nominal + SEARCH; candidate++) {
          let dot = 0, energy = 0;
          for (let i = 0; i < HOP; i++) { const v = sample(candidate + i); dot += this.tail[i] * v; energy += v * v; }
          const value = dot / Math.sqrt(energy + 1) - Math.abs(candidate - nominal) * 1e-6;
          if (value > score) { score = value; best = candidate; }
        }
      }
      const count = final ? Math.min(HOP, target - this.emitted) : HOP;
      const out = Buffer.alloc(count * 2);
      for (let i = 0; i < count; i++) {
        const mix = i / HOP;
        const v = this.tail ? this.tail[i] * (1 - mix) + sample(best + i) * mix : sample(best + i);
        out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v))), i * 2);
      }
      this.tail = Array.from({ length: HOP }, (_, i) => sample(best + HOP + i));
      pieces.push(out); this.emitted += count;
      this.position += HOP * this.factor;
    }
    return Buffer.concat(pieces);
  }
  flush() {
    if (this.input.length & 1) throw Error("PCM tronque : dernier echantillon incomplet");
    const out = this.render(true); this.reset(); return out;
  }
}
