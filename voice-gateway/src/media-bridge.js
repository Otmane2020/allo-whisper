import dgram from "node:dgram";

const SIZE = 160; // 20 ms, G.711 mu-law 8 kHz, RTP payload type 0.
const PREBUFFER = 6; // 120 ms

export class RtpBridge {
  constructor({ host, port, ssrc }) {
    Object.assign(this, { host, port, ssrc: ssrc ?? Math.floor(Math.random() * 0xffffffff) });
    this.socket = dgram.createSocket("udp4");
    this.remote = null;
    this.sequence = 0;
    this.timestamp = 0;
    this.queue = [];
    this.remainder = Buffer.alloc(0);
    this.onAudio = null;
    this.timer = null;
    this.stats = { received: 0, sent: 0, agentBytes: 0, maxQueueMs: 0 };
    this.paused = false;
    this.onAgentPacket = null;
    this.playing = false;
    this.flushed = false;
  }

  setRemote(address, port) {
    const p = Number(port);
    if (!address || !Number.isInteger(p) || p < 1 || p > 65535) throw Error("Destination RTP invalide");
    this.remote = { address, port: p };
  }

  start() {
    this.socket.on("error", (err) => console.error("Erreur socket RTP", err.message));
    this.socket.on("message", (packet, peer) => {
      if (packet.length < 12 || (packet[0] >> 6) !== 2 || (packet[1] & 127) !== 0) return;
      if (this.remote && (peer.address !== this.remote.address || peer.port !== this.remote.port)) return;
      let offset = 12 + (packet[0] & 15) * 4;
      if (packet[0] & 16) {
        if (packet.length < offset + 4) return;
        offset += 4 + packet.readUInt16BE(offset + 2) * 4;
      }
      let end = packet.length;
      if (packet[0] & 32) {
        const padding = packet[end - 1];
        if (!padding || padding > end - offset) return;
        end -= padding;
      }
      if (end <= offset) return;
      if (!this.remote) this.remote = { address: peer.address, port: peer.port };
      this.stats.received++;
      this.onAudio?.(packet.subarray(offset, end));
    });
    this.socket.bind(this.port, this.host);
    // Horloge sans dérive : setInterval(20) de Node glisse de plusieurs ms
    // par tick, ce qui provoquait des trous audio réguliers côté Asterisk.
    // On envoie autant de paquets que le temps réellement écoulé l'exige.
    this.clockStart = Date.now();
    this.packetsDue = 0;
    this.timer = setInterval(() => this.pump(), 10);
  }

  pump() {
    const due = Math.floor((Date.now() - this.clockStart) / 20);
    let burst = 0;
    while (this.packetsDue < due && burst < 5) {
      this.packetsDue++;
      burst++;
      this.tick();
    }
    if (due - this.packetsDue > 10) this.packetsDue = due; // resynchronise après une pause longue
  }

  tick() {
    if (!this.remote || this.paused) return;
    // Tampon de gigue : on attend ~120 ms d'audio avant de commencer une
    // réplique, pour ne pas hacher la voix si Deepgram envoie par à-coups.
    if (!this.playing && (this.queue.length >= PREBUFFER || (this.queue.length && this.flushed))) this.playing = true;
    const hasAudio = this.playing && this.queue.length > 0;
    const payload = (hasAudio ? this.queue.shift() : null) ?? Buffer.alloc(SIZE, 255);
    if (!this.queue.length) { this.playing = false; this.flushed = false; }
    const header = Buffer.alloc(12);
    header[0] = 128;
    header[1] = 0;
    header.writeUInt16BE(this.sequence++ & 65535, 2);
    header.writeUInt32BE(this.timestamp >>> 0, 4);
    header.writeUInt32BE(this.ssrc >>> 0, 8);
    this.timestamp += SIZE;
    this.socket.send(Buffer.concat([header, payload]), this.remote.port, this.remote.address);
    this.stats.sent++;
    if (hasAudio) this.onAgentPacket?.();
  }

  pushAudio(audio) {
    this.stats.agentBytes += audio.length;
    const data = Buffer.concat([this.remainder, audio]);
    let offset = 0;
    while (offset + SIZE <= data.length) {
      this.queue.push(Buffer.from(data.subarray(offset, offset + SIZE)));
      offset += SIZE;
    }
    this.remainder = Buffer.from(data.subarray(offset));
    this.stats.maxQueueMs = Math.max(this.stats.maxQueueMs, this.queue.length * 20);
    // Preserve complete greetings; reject pathological buffering rather than truncating it.
    if (this.queue.length > 3000) throw Error("File audio RTP superieure a 60 secondes");
  }

  flushAudio() {
    this.flushed = true;
    if (!this.remainder.length) return;
    const last = Buffer.alloc(SIZE, 255);
    this.remainder.copy(last);
    this.queue.push(last);
    this.remainder = Buffer.alloc(0);
  }

  clearAudio() { this.queue = []; this.remainder = Buffer.alloc(0); this.playing = false; this.flushed = false; }
  pauseOutput() { this.paused = true; }
  resumeOutput() { this.paused = false; }
  async waitForDrain() {
    const deadline = Date.now() + 14000;
    while (this.queue.length && Date.now() < deadline) await new Promise(r => setTimeout(r, 20));
    // RTP packet has only just been sent: allow playout before hanging up.
    await new Promise(r => setTimeout(r, 150));
  }
  reset() {
    this.clearAudio(); this.remote = null; this.onAudio = null;
    this.stats = { received: 0, sent: 0, agentBytes: 0, maxQueueMs: 0 };
    this.onAgentPacket = null; this.paused = false;
  }
  close() {
    clearInterval(this.timer);
    try { this.socket.close(); } catch { /* already closed */ }
  }
}
