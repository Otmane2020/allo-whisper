import { createHmac, timingSafeEqual } from "crypto";

export const VOICE_PATH = "/api/public/twilio-voice";
export const PROCESS_PATH = "/api/public/twilio-process";

export function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function twiml(body: string) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`, {
    status: 200,
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}

/** URL publique de la requête, telle que Twilio l'a signée. */
export function publicUrl(request: Request) {
  const proto = request.headers.get("x-forwarded-proto");
  const host = request.headers.get("host");
  const parsed = new URL(request.url);
  if (proto && host) return `${proto}://${host}${parsed.pathname}${parsed.search}`;
  return request.url;
}

export function origin(request: Request) {
  const url = new URL(publicUrl(request));
  return `${url.protocol}//${url.host}`;
}

export function isValidTwilioSignature(
  authToken: string,
  signature: string | null,
  url: string,
  params: Record<string, string>,
) {
  if (!signature) return false;
  const data =
    url +
    Object.keys(params)
      .sort()
      .map((key) => key + params[key])
      .join("");
  const expected = createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function say(text: string) {
  return `<Say language="fr-FR" voice="Polly.Lea">${escapeXml(text)}</Say>`;
}

export function gather(actionUrl: string, inner: string) {
  return `<Gather input="speech" language="fr-FR" speechTimeout="auto" method="POST" action="${escapeXml(actionUrl)}">${inner}</Gather>`;
}

/** 07XXXXXXXX -> +337XXXXXXXX ; accepte déjà le format E.164. */
export function normalizeFrenchNumber(input: string) {
  const cleaned = input.replace(/[\s.\-()]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return cleaned;
  if (/^00\d{8,15}$/.test(cleaned)) return `+${cleaned.slice(2)}`;
  if (/^0[1-9]\d{8}$/.test(cleaned)) return `+33${cleaned.slice(1)}`;
  if (/^33\d{9}$/.test(cleaned)) return `+${cleaned}`;
  return null;
}
