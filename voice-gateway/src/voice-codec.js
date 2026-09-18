// G.711 mu-law conversion around WSOLA; transport encoding stays unchanged.
export function decodeMulaw(audio) {
  const pcm = Buffer.alloc(audio.length * 2);
  for (let i = 0; i < audio.length; i++) {
    const u = (~audio[i]) & 255;
    const value = (((u & 15) << 3) + 132) << ((u >> 4) & 7);
    pcm.writeInt16LE(u & 128 ? 132 - value : value - 132, i * 2);
  }
  return pcm;
}
export function encodeMulaw(pcm) {
  if (pcm.length & 1) throw Error("PCM incomplet");
  const out = Buffer.alloc(pcm.length / 2);
  for (let i = 0; i < out.length; i++) {
    let s = pcm.readInt16LE(i * 2), sign = s < 0 ? 128 : 0;
    s = Math.min(32635, Math.abs(s)) + 132;
    let exponent = 7;
    for (let mask = 16384; exponent > 0 && !(s & mask); exponent--, mask >>= 1) {}
    out[i] = (~(sign | (exponent << 4) | ((s >> (exponent + 3)) & 15))) & 255;
  }
  return out;
}
