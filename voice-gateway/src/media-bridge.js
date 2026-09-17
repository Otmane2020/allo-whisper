import dgram from "node:dgram";

import { BYTES_PER_PACKET, SAMPLES_PER_PACKET, decodeRtp, encodeRtp } from "./rtp.js";

/**
 * Pont audio RTP : reçoit l'audio de l'appelant (Asterisk externalMedia) et
 * renvoie l'audio de l'agent. Un seul socket par passerelle, donc un appel
 * simultané (voir README).
 */
export class RtpBridge {
  constructor({ host, port, ssrc }) {
    this.host = host;
    this.port = port;
    this.ssrc = ssrc ?? Math.floor(Math.random() * 0xffffffff);
    this.socket = dgram.createSocket("udp4");
    this.remote = null;
    this.sequence = 0;
    this.timestamp = 0;
    this.queue = [];
    this.onAudio = null;
    this.timer = null;
  }

  start() {
    this.socket.on("message", (packet, rinfo) => {
      // L'adresse d'Asterisk est apprise sur le premier paquet reçu (RTP symétrique).
      this.remote = rinfo;
      const decoded = decodeRtp(packet);
      if (decoded && decoded.payload.length > 0) this.onAudio?.(decoded.payload);
    });
    this.socket.bind(this.port, this.host);
    // Cadence téléphonie : un paquet de 20 ms toutes les 20 ms, silence si vide.
    this.timer = setInterval(() => this.tick(), 20);
  }

  tick() {
    if (!this.remote) return;
    const payload = this.queue.length > 0 ? this.queue.shift() : Buffer.alloc(BYTES_PER_PACKET);
    const packet = encodeRtp({
      payloadType: 96,
      sequenceNumber: this.sequence++,
      timestamp: this.timestamp,
      ssrc: this.ssrc,
      payload,
    });
    this.timestamp += SAMPLES_PER_PACKET;
    this.socket.send(packet, this.remote.port, this.remote.address);
  }

  // Audio de l'agent (PCM 16 bits 8 kHz mono) découpé en paquets de 20 ms.
  pushAudio(pcm) {
    for (let offset = 0; offset + BYTES_PER_PACKET <= pcm.length; offset += BYTES_PER_PACKET) {
      this.queue.push(pcm.subarray(offset, offset + BYTES_PER_PACKET));
    }
    // File bornée à 1 s : au-delà on abandonne le plus ancien pour limiter la latence.
    while (this.queue.length > 50) this.queue.shift();
  }

  // Interruption naturelle : le client parle, on vide immédiatement l'audio
  // de l'agent en attente pour qu'il s'arrête de parler.
  clearAudio() {
    this.queue = [];
  }

  close() {
    clearInterval(this.timer);
    try {
      this.socket.close();
    } catch {
      // déjà fermé
    }
  }
}
