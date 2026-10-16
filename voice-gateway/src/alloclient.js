import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { warn } from "./logger.js";

/**
 * Échanges avec AlloClient : identification de l'entreprise, récupération de
 * sa configuration téléphonique et remontée des événements d'appel. Toutes
 * les requêtes sont authentifiées par le secret partagé VOICE_GATEWAY_SECRET,
 * qui ne quitte jamais ce serveur.
 */
export function lookupUrl(base, to) {
  return `${base}/api/public/telephony/lookup?to=${encodeURIComponent(to)}`;
}

export function configUrl(base, businessId) {
  return `${base}/api/telephony/config/${businessId}`;
}

export function eventsUrl(base) {
  return `${base}/api/public/voice-events`;
}

export function callbackJobsUrl(base) {
  return `${base}/api/public/telephony/callback-jobs`;
}

export function salesContextUrl(base) {
  return `${base}/api/public/telephony/sales-context`;
}

export function prospectContextUrl(base, prospectId) {
  return `${base}/api/public/telephony/prospect-context?id=${encodeURIComponent(prospectId)}`;
}

export function customerContextUrl(base, businessId, phone) {
  const params = new URLSearchParams({ businessId, phone });
  return `${base}/api/public/telephony/customer-context?${params.toString()}`;
}

function authHeaders(cfg) {
  // Certains reverse proxies/CDN refusent les requêtes serveur-à-serveur sans
  // User-Agent explicite et renvoient 403 avant même d'atteindre la route.
  return {
    Authorization: `Bearer ${cfg.gatewaySecret}`,
    Accept: "application/json",
    "User-Agent": "AlloClient-Voice-Gateway/1.0",
  };
}

export async function lookupBusiness(cfg, to) {
  const response = await fetch(lookupUrl(cfg.alloClientUrl, to), {
    headers: authHeaders(cfg),
    signal: AbortSignal.timeout(2500),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`identification entreprise : HTTP ${response.status}`);
  const body = await response.json();
  return body.businessId ?? null;
}

export async function fetchTelephonyConfig(cfg, businessId) {
  const response = await fetch(configUrl(cfg.alloClientUrl, businessId), {
    headers: authHeaders(cfg),
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) throw new Error(`configuration téléphonique : HTTP ${response.status}`);
  const body = await response.json();
  return body.config;
}

export async function fetchSalesContext(cfg) {
  const response = await fetch(salesContextUrl(cfg.alloClientUrl), {
    headers: authHeaders(cfg),
    signal: AbortSignal.timeout(2800),
  });
  if (!response.ok) throw new Error("Contexte commercial : HTTP " + response.status);
  const payload = await response.json();
  if (!payload?.ok || payload.version !== 2 || payload.pricing?.mode !== "personalized_quote") {
    throw new Error("Contexte commercial invalide");
  }
  return payload;
}

export async function fetchProspectContext(cfg, prospectId) {
  if (!prospectId) return null;
  const response = await fetch(prospectContextUrl(cfg.alloClientUrl, prospectId), {
    headers: authHeaders(cfg),
    signal: AbortSignal.timeout(2500),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`contexte prospect : HTTP ${response.status}`);
  const body = await response.json();
  return body.prospect ?? null;
}

export async function fetchCustomerContext(cfg, businessId, phone) {
  if (!businessId || !phone) return null;
  const response = await fetch(customerContextUrl(cfg.alloClientUrl, businessId, phone), {
    headers: authHeaders(cfg),
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) throw new Error(`contexte client : HTTP ${response.status}`);
  const body = await response.json();
  return body.customer ?? null;
}

export async function postVoiceEvent(cfg, payload) {
  try {
    const response = await fetch(eventsUrl(cfg.alloClientUrl), {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: { ...authHeaders(cfg), "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) warn("voice-events refusé", { status: response.status });
    return response.ok;
  } catch (err) {
    warn("voice-events injoignable", { message: err.message });
    return false;
  }
}

export async function claimCallbackJob(cfg) {
  const response = await fetch(callbackJobsUrl(cfg.alloClientUrl), {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    headers: { ...authHeaders(cfg), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "claim", linePhone: cfg.ovhPhoneNumber }),
  });
  if (!response.ok) throw new Error(`file de rappels : HTTP ${response.status}`);
  return (await response.json()).job ?? null;
}

export async function completeCallbackJob(cfg, id, ok, error) {
  const response = await fetch(callbackJobsUrl(cfg.alloClientUrl), {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    headers: { ...authHeaders(cfg), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "complete", id, ok, error }),
  });
  if (!response.ok) throw new Error(`confirmation rappel : HTTP ${response.status}`);
}

export async function downloadToFile(url, dest) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok || !response.body) throw new Error(`téléchargement : HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(dest));
}
