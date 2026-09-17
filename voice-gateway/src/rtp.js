export const SAMPLES_PER_PACKET = 160; // 20 ms à 8 kHz
export const BYTES_PER_PACKET = SAMPLES_PER_PACKET * 2; // PCM 16 bits mono

export function encodeRtp({ payloadType = 96, sequenceNumber, timestamp, ssrc, payload }) {
  const header = Buffer.alloc(12);
  header[0] = 0x80; // RTP version 2, sans extension
  header[1] = payloadType & 0x7f;
  header.writeUInt16BE(sequenceNumber & 0xffff, 2);
  header.writeUInt32BE(timestamp >>> 0, 4);
  header.writeUInt32BE(ssrc >>> 0, 8);
  return Buffer.concat([header, payload]);
}

export function decodeRtp(packet) {
  if (packet.length < 12 || (packet[0] & 0xc0) !== 0x80) return null;
  const csrcCount = packet[0] & 0x0f;
  // Pas d'extension d'en-tête avec Asterisk externalMedia (connection_type=client).
  const headerLength = 12 + csrcCount * 4;
  if (packet.length < headerLength) return null;
  return {
    payloadType: packet[1] & 0x7f,
    sequenceNumber: packet.readUInt16BE(2),
    timestamp: packet.readUInt32BE(4),
    ssrc: packet.readUInt32BE(8),
    payload: packet.subarray(headerLength),
  };
}
