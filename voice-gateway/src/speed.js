// Accélération de la voix de l'agent sans changer sa hauteur (pas d'effet
// « voix de dessin animé »). Deepgram ne propose le réglage `speed` que pour
// l'anglais et l'espagnol ; pour les voix françaises on applique donc un
// time-stretch WSOLA directement sur le PCM 16 bits 8 kHz mono reçu de
// Deepgram, avant l'envoi vers Asterisk.
//
// Principe : on écrit des fenêtres de 20 ms dans la sortie toutes les 10 ms,
// mais on avance dans l'entrée de 10 ms × facteur à chaque pas. Avant
// d'écrire une fenêtre, on cherche autour de la position attendue le décalage
// dont la corrélation avec la fin déjà écrite est la meilleure (WSOLA), ce
// qui évite les clics aux raccords.

const WIN = 160; // fenêtre de 20 ms à 8 kHz
const HOP_OUT = 80; // avancée de sortie : 10 ms
const SEARCH = 32; // recherche de corrélation sur ±4 ms

const HANN = new Float32Array(WIN);
for (let i = 0; i < WIN; i++) HANN[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WIN - 1));

export const DEFAULT_VOICE_SPEED = 1.15;
export const MIN_VOICE_SPEED = 1.0;
export const MAX_VOICE_SPEED = 1.4;

export function clampVoiceSpeed(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_VOICE_SPEED;
  return Math.min(MAX_VOICE_SPEED, Math.max(MIN_VOICE_SPEED, n));
}

export class VoiceSpeedUp {
  constructor(factor = DEFAULT_VOICE_SPEED) {
    this.factor = clampVoiceSpeed(factor);
    this.hopIn = Math.round(HOP_OUT * this.factor);
    // Échantillons d'entrée reçus mais pas encore consommés.
    this.pending = new Int16Array(0);
    // Fin déjà écrite, conservée pour la recherche de corrélation.
    this.tail = new Float32Array(HOP_OUT);
  }

  // Transforme un bloc PCM (Buffer) et renvoie le PCM accéléré (Buffer).
  // Un reste d'environ 30 ms est conservé pour le bloc suivant ; il est
  // émis par flush() en fin de réplique.
  process(chunk) {
    if (this.factor <= 1.001) return chunk;
    const incoming = new Int16Array(chunk.buffer, chunk.byteOffset, chunk.byteLength >> 1);
    const all = new Int16Array(this.pending.length + incoming.length);
    all.set(this.pending);
    all.set(incoming, this.pending.length);

    // On garde de quoi écrire une dernière fenêtre complète en réserve.
    const safe = all.length - (WIN + this.hopIn + SEARCH);
    if (safe <= 0) {
      this.pending = all;
      return Buffer.alloc(0);
    }
    const { out, outLen, consumed } = this.stretch(all, safe);
    this.pending = all.subarray(consumed);
    return toPcm(out, outLen);
  }

  // Fin de réplique : émet tout ce qui reste, sans réserve.
  flush() {
    if (this.factor <= 1.001) {
      const rest = Buffer.from(this.pending.buffer, this.pending.byteOffset, this.pending.byteLength);
      this.pending = new Int16Array(0);
      return rest;
    }
    if (this.pending.length <= WIN) {
      this.pending = new Int16Array(0);
      return Buffer.alloc(0);
    }
    const { out, outLen } = this.stretch(this.pending, this.pending.length - WIN);
    this.pending = new Int16Array(0);
    return toPcm(out, outLen);
  }

  // Time-stretch WSOLA des `limit` premiers échantillons de `samples`.
  stretch(samples, limit) {
    const outLen = Math.ceil(limit / this.factor) + WIN;
    const out = new Float32Array(outLen);
    const norm = new Float32Array(outLen);
    let inPos = 0;
    let outPos = 0;
    while (inPos + WIN <= limit + WIN && inPos + WIN <= samples.length && outPos + WIN <= outLen) {
      // Meilleur alignement autour de la position attendue : corrélation
      // avec les 10 ms déjà écrites (this.tail) sur la zone de recouvrement.
      let best = inPos;
      let bestScore = -Infinity;
      const lo = Math.max(0, inPos - SEARCH);
      const hi = Math.min(samples.length - WIN, inPos + SEARCH);
      for (let cand = lo; cand <= hi; cand++) {
        let score = 0;
        for (let i = 0; i < HOP_OUT; i++) score += this.tail[i] * samples[cand + i];
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      for (let i = 0; i < WIN; i++) {
        out[outPos + i] += samples[best + i] * HANN[i];
        norm[outPos + i] += HANN[i];
      }
      // Mémorise la fin écrite (non normalisée) pour la corrélation suivante.
      for (let i = 0; i < HOP_OUT; i++) this.tail[i] = out[outPos + HOP_OUT + i];
      inPos = best + this.hopIn;
      outPos += HOP_OUT;
      if (inPos >= limit) break;
    }
    return { out, outLen: outPos + WIN <= outLen ? Math.min(outPos + HOP_OUT, outLen) : outLen, consumed: Math.min(inPos, samples.length) };
  }
}

function toPcm(out, outLen) {
  const pcm = Buffer.alloc(outLen * 2);
  for (let i = 0; i < outLen; i++) {
    // La fenêtre de Hann à recouvrement 50 % somme à 1 ; on ne divise que si
    // le décalage WSOLA a fait chevaucher davantage, pour éviter l'écrêtage.
    const v = out[i] * (norm0(out, i) > 1 ? 1 / norm0(out, i) : 1);
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v))), i * 2);
  }
  return pcm;
}

// norm est propre à chaque appel de stretch ; on la stocke sur l'objet out.
function norm0(out, i) {
  return out.norm ? out.norm[i] : 1;
}
