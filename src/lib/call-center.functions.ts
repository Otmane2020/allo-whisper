import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { shopifyGraphql, type StoreRow } from "@/lib/stores.functions";

export type CallCenterContact = {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  source: string;
  lastOrderRef: string;
  notes: string;
  updatedAt: string;
};

const cleanText = (value: unknown, max = 200) =>
  String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function normalizePhone(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0033")) digits = digits.slice(4);
  else if (digits.startsWith("33") && digits.length >= 11) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) return `+33${digits.slice(1)}`;
  if (digits.length === 9) return `+33${digits}`;
  if (raw.startsWith("+") && /^\+\d{10,14}$/.test(raw.replace(/\s/g, "")))
    return raw.replace(/\s/g, "");
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  return digits.length >= 10 && digits.length <= 14 ? `+${digits}` : "";
}

function samePhone(a: unknown, b: unknown) {
  const aa = normalizePhone(a);
  const bb = normalizePhone(b);
  return Boolean(aa && bb && aa === bb);
}

function safeDomain(value: string) {
  return value.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

function callContactFromRow(row: any, ownNumber: string | null): CallCenterContact | null {
  const remote =
    row.direction?.startsWith("outbound") ? row.to_number : row.from_number;
  const phone = normalizePhone(remote);
  if (!phone || (ownNumber && samePhone(phone, ownNumber))) return null;
  return {
    id: `history:${phone}`,
    name: "Contact récent",
    company: "",
    phone,
    email: "",
    source: "historique",
    lastOrderRef: "",
    notes: row.summary ?? "",
    updatedAt: row.started_at ?? row.created_at ?? new Date(0).toISOString(),
  };
}

export const listCallCenterContacts = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const db = context.supabase as any;
    const [contactsResult, callsResult, lineResult] = await Promise.all([
      db
        .from("call_center_contacts")
        .select("id,name,company,phone,email,source,last_order_ref,notes,updated_at")
        .eq("business_id", context.userId)
        .order("updated_at", { ascending: false })
        .limit(300),
      db
        .from("calls")
        .select("direction,from_number,to_number,summary,started_at,created_at")
        .eq("business_id", context.userId)
        .order("started_at", { ascending: false })
        .limit(120),
      db
        .from("telephony_configs")
        .select("ovh_number")
        .eq("business_id", context.userId)
        .maybeSingle(),
    ]);

    const ownNumber = lineResult.data?.ovh_number ?? null;
    const contacts: CallCenterContact[] = (contactsResult.data ?? []).map((row: any) => ({
      id: row.id,
      name: row.name ?? "Sans nom",
      company: row.company ?? "",
      phone: row.phone ?? "",
      email: row.email ?? "",
      source: row.source ?? "manuel",
      lastOrderRef: row.last_order_ref ?? "",
      notes: row.notes ?? "",
      updatedAt: row.updated_at,
    }));

    const seen = new Set(contacts.map((contact) => normalizePhone(contact.phone)).filter(Boolean));
    for (const row of callsResult.data ?? []) {
      const contact = callContactFromRow(row, ownNumber);
      if (!contact || seen.has(contact.phone)) continue;
      seen.add(contact.phone);
      contacts.push(contact);
    }

    return {
      ok: true as const,
      contacts,
      migrationReady: !contactsResult.error,
      message:
        contactsResult.error && String(contactsResult.error.code) === "42P01"
          ? "La table d'annuaire doit encore être appliquée à Supabase. L'historique reste disponible."
          : contactsResult.error
            ? "Annuaire partiellement disponible."
            : "",
    };
  });

const contactInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  company: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().min(6).max(30),
  email: z.string().trim().email().max(200).optional().or(z.literal("")).default(""),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const saveCallCenterContact = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) => contactInput.parse(data))
  .handler(async ({ data, context }) => {
    const phone = normalizePhone(data.phone);
    if (!phone) return { ok: false as const, message: "Numéro de téléphone invalide." };
    const db = context.supabase as any;
    const row = {
      business_id: context.userId,
      name: data.name,
      company: data.company,
      phone,
      email: data.email || null,
      notes: data.notes,
      source: "manuel",
      updated_at: new Date().toISOString(),
    };
    const query = data.id
      ? db.from("call_center_contacts").update(row).eq("id", data.id).eq("business_id", context.userId)
      : db.from("call_center_contacts").upsert(row, { onConflict: "business_id,phone" });
    const { error } = await query;
    if (error) {
      return {
        ok: false as const,
        message:
          String(error.code) === "42P01"
            ? "La migration de l'annuaire n'est pas encore appliquée à Supabase."
            : "Impossible d'enregistrer ce contact.",
      };
    }
    return { ok: true as const, message: "Contact enregistré." };
  });

export const deleteCallCenterContact = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const db = context.supabase as any;
    const { error } = await db
      .from("call_center_contacts")
      .delete()
      .eq("id", data.id)
      .eq("business_id", context.userId);
    return error
      ? { ok: false as const, message: "Suppression impossible." }
      : { ok: true as const, message: "Contact supprimé." };
  });

async function importShopifyContacts(store: StoreRow) {
  const query = `query CallCenterContacts {
    orders(first: 100, reverse: true) {
      nodes {
        id
        name
        email
        phone
        customer { firstName lastName email phone }
        shippingAddress { name phone }
        billingAddress { name phone }
      }
    }
  }`;
  const payload = await shopifyGraphql(store, query);
  const nodes =
    (payload["orders"] as { nodes?: Record<string, any>[] } | undefined)?.nodes ?? [];
  return nodes.map((order) => {
    const customer = order["customer"] ?? {};
    const shipping = order["shippingAddress"] ?? {};
    const billing = order["billingAddress"] ?? {};
    const phone = normalizePhone(
      order["phone"] || customer["phone"] || shipping["phone"] || billing["phone"],
    );
    const fullName =
      cleanText(
        [customer["firstName"], customer["lastName"]].filter(Boolean).join(" ") ||
          shipping["name"] ||
          billing["name"] ||
          "Client e-commerce",
        120,
      ) || "Client e-commerce";
    return {
      name: fullName,
      company: store.name,
      phone,
      email: cleanText(order["email"] || customer["email"], 200),
      source: "shopify",
      source_ref: cleanText(order["id"], 250),
      last_order_ref: cleanText(order["name"], 100),
    };
  });
}

async function importWooContacts(store: StoreRow) {
  const domain = safeDomain(store.domain);
  const key = store.api_key ?? "";
  const secret = store.api_secret ?? "";
  const url = new URL(`https://${domain}/wp-json/wc/v3/orders`);
  url.searchParams.set("per_page", "100");
  url.searchParams.set("orderby", "date");
  url.searchParams.set("order", "desc");
  url.searchParams.set("consumer_key", key);
  url.searchParams.set("consumer_secret", secret);
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`WooCommerce HTTP ${response.status}`);
  const rows = (await response.json()) as Record<string, any>[];
  return rows.map((order) => {
    const billing = order["billing"] ?? {};
    return {
      name:
        cleanText([billing["first_name"], billing["last_name"]].filter(Boolean).join(" "), 120) ||
        "Client e-commerce",
      company: cleanText(billing["company"] || store.name, 160),
      phone: normalizePhone(billing["phone"]),
      email: cleanText(billing["email"], 200),
      source: "woocommerce",
      source_ref: cleanText(order["id"], 250),
      last_order_ref: cleanText(order["number"] || order["id"], 100),
    };
  });
}

export const importCallCenterContactsFromStores = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const admin = supabaseAdmin as any;
    const { data: stores, error } = await admin
      .from("stores")
      .select("*")
      .eq("user_id", context.userId)
      .eq("status", "connected")
      .eq("access_orders", true);
    if (error) return { ok: false as const, imported: 0, message: "Boutiques indisponibles." };

    let imported = 0;
    const errors: string[] = [];
    for (const rawStore of stores ?? []) {
      const store = rawStore as StoreRow;
      try {
        const rows =
          store.platform === "shopify"
            ? await importShopifyContacts(store)
            : store.platform === "woocommerce"
              ? await importWooContacts(store)
              : [];
        const contacts = rows.filter((row) => row.phone);
        if (!contacts.length) continue;
        const { error: upsertError } = await admin.from("call_center_contacts").upsert(
          contacts.map((row) => ({
            business_id: context.userId,
            ...row,
            updated_at: new Date().toISOString(),
          })),
          { onConflict: "business_id,phone" },
        );
        if (upsertError) throw upsertError;
        imported += contacts.length;
      } catch (cause) {
        errors.push(
          `${store.name}: ${cause instanceof Error ? cause.message : "import impossible"}`,
        );
      }
    }

    if (!imported && errors.length) {
      return {
        ok: false as const,
        imported: 0,
        message:
          "Aucun contact importé. Vérifiez l'accès aux données clients de la boutique. " +
          errors.slice(0, 2).join(" · "),
      };
    }
    return {
      ok: true as const,
      imported,
      message:
        imported > 0
          ? `${imported} contact(s) e-commerce ajouté(s) ou mis à jour.`
          : "Aucun nouveau numéro client trouvé dans les commandes accessibles.",
      warnings: errors.slice(0, 3),
    };
  });

export const getOperatorSipConfig = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const gatewayUrl = (
      process.env["VOICE_GATEWAY_URL"] || "http://51.178.17.236:3000"
    ).replace(/\/+$/, "");

    const db = context.supabase as any;
    const { data: config } = await db
      .from("telephony_configs")
      .select("ovh_number")
      .eq("business_id", context.userId)
      .maybeSingle();
    const ownNumber = normalizePhone(config?.ovh_number);
    let mobileUsage: { blocked: boolean; remainingMinutes: number; outboundAllowed: boolean } | null = null;
    try {
      const { loadBusinessUsageWithClient } = await import("@/lib/usage.server");
      const usage = await loadBusinessUsageWithClient(context.supabase, context.userId);
      mobileUsage = {
        blocked: usage.blocked,
        remainingMinutes: usage.remainingMinutes,
        outboundAllowed: usage.outboundAllowed,
      };
    } catch (error) {
      console.warn("[call-center] mobile usage unavailable", error);
    }

    if (!ownNumber) {
      return {
        ok: false as const,
        ready: false as const,
        message: "Aucune ligne téléphonique n'est rattachée à ce compte.",
      };
    }

    const request = getRequest();
    const authorization = request?.headers.get("authorization") ?? "";
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
    if (!authorization || !publishableKey) {
      return {
        ok: false as const,
        ready: false as const,
        lineNumber: ownNumber,
        message: "Session téléphonique indisponible. Reconnectez-vous puis réessayez.",
      };
    }

    try {
      const response = await fetch(`${gatewayUrl}/operator-config`, {
        method: "POST",
        headers: {
          Authorization: authorization,
          "x-supabase-key": publishableKey,
        },
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      });
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        line_number?: string;
        webrtc_ready?: boolean;
        webrtc_wss_url?: string;
        username?: string;
        password?: string;
        message?: string;
      } | null;

      if (!response.ok || payload?.ok === false) {
        return {
          ok: false as const,
          ready: false as const,
          lineNumber: ownNumber,
          message: payload?.message || "Le poste opérateur n'a pas pu être authentifié.",
        };
      }
      if (!samePhone(payload?.line_number, ownNumber)) {
        return {
          ok: false as const,
          ready: false as const,
          lineNumber: ownNumber,
          message: "Cette passerelle ne correspond pas à la ligne de votre entreprise.",
        };
      }

      const wssUrl = cleanText(payload?.webrtc_wss_url, 500);
      if (!payload?.webrtc_ready || !/^wss:\/\//i.test(wssUrl)) {
        return {
          ok: true as const,
          ready: false as const,
          lineNumber: ownNumber,
          message: "Passerelle connectée. Le poste WebRTC est en cours d'activation.",
        };
      }

      const host = new URL(wssUrl.replace(/^wss:/, "https:")).hostname;
      return {
        ok: true as const,
        ready: true as const,
        authorized: true as const,
        lineNumber: ownNumber,
        wssUrl,
        sipDomain: host,
        username: cleanText(payload?.username, 80) || "operator",
        password: cleanText(payload?.password, 200),
        outboundBlocked: mobileUsage?.outboundAllowed === false,
        mobileBlocked: mobileUsage?.blocked ?? false,
        mobileRemainingMinutes: mobileUsage?.remainingMinutes ?? null,
        message: "",
      };
    } catch (error) {
      console.error("[call-center] operator gateway", error);
      return {
        ok: false as const,
        ready: false as const,
        lineNumber: ownNumber,
        message: "Passerelle téléphonique joignable via téléphonique, poste WebRTC à reconnecter.",
      };
    }
  });

export const requestProspectLiveMonitor = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) => z.object({ prospectId: z.string().uuid().optional() }).parse(data ?? {}))
  .handler(async ({ data }) => {
    const gatewayUrl = (
      process.env["VOICE_GATEWAY_URL"] || "http://51.178.17.236:3000"
    ).replace(/\/+$/, "");

    const request = getRequest();
    const authorization = request?.headers.get("authorization") ?? "";
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
    if (!authorization || !publishableKey) {
      return {
        ok: false as const,
        monitoring: false,
        status: "unavailable" as const,
        message: "Session téléphonique indisponible.",
      };
    }

    try {
      const response = await fetch(`${gatewayUrl}/operator-monitor`, {
        method: "POST",
        headers: {
          Authorization: authorization,
          "x-supabase-key": publishableKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prospectId: data.prospectId ?? "" }),
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        monitoring?: boolean;
        status?:
          | "waiting"
          | "dialing"
          | "ringing"
          | "connected"
          | "voicemail"
          | "answered"
          | "transferred"
          | "phone_off"
          | "unreachable"
          | "busy"
          | "rejected"
          | "no_answer"
          | "ended";
        voicemail_message_left?: boolean;
        message?: string;
      };
      if (!response.ok || payload.ok === false) {
        return {
          ok: false as const,
          monitoring: false,
          status: "unavailable" as const,
          message: payload.message || "Écoute en direct indisponible.",
        };
      }
      return {
        ok: true as const,
        monitoring: Boolean(payload.monitoring),
        status: payload.status ?? "waiting",
        voicemailMessageLeft: Boolean(payload.voicemail_message_left),
        message: payload.message || "",
      };
    } catch (error) {
      console.error("[call-center] prospect live monitor", error);
      return {
        ok: false as const,
        monitoring: false,
        status: "unavailable" as const,
        message: "La passerelle d’écoute ne répond pas.",
      };
    }
  });

export const prepareOperatorHoldAudio = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const gatewayUrl = (
      process.env["VOICE_GATEWAY_URL"] || "http://51.178.17.236:3000"
    ).replace(/\/+$/, "");

    const request = getRequest();
    const authorization = request?.headers.get("authorization") ?? "";
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
    if (!authorization || !publishableKey) {
      return {
        ok: false as const,
        prepared: false,
        message: "Session téléphonique indisponible.",
      };
    }

    try {
      const response = await fetch(`${gatewayUrl}/operator-prepare-audio`, {
        method: "POST",
        headers: {
          Authorization: authorization,
          "x-supabase-key": publishableKey,
        },
        signal: AbortSignal.timeout(15000),
        redirect: "error",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        prepared?: boolean;
        hold_music_type?: string;
        message?: string;
      };
      if (!response.ok || payload.ok === false) {
        return {
          ok: false as const,
          prepared: false,
          message: payload.message || "Musique d'attente indisponible sur le poste opérateur.",
        };
      }
      return {
        ok: true as const,
        prepared: Boolean(payload.prepared),
        holdMusicType: payload.hold_music_type ?? "none",
        message: "",
      };
    } catch {
      return {
        ok: false as const,
        prepared: false,
        message: "Synchronisation de la musique d'attente impossible.",
      };
    }
  });

function classifyOperatorFailure(summary: string) {
  const value = summary
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (/busy|occupe/.test(value)) return "occupe";
  if (/reject|refuse|declin|forbidden|603/.test(value)) return "refuse";
  if (/subscriber absent|switched off|eteint|power off/.test(value)) return "telephone_eteint";
  if (/unavailable|unreachable|temporarily unavailable|480|no user responding/.test(value))
    return "injoignable";
  if (/no answer|timeout|timed out|408/.test(value)) return "sans_reponse";
  if (/not found|invalid number|404|484/.test(value)) return "echec";
  return "echec";
}

const operatorCallEvent = z.object({
  callSid: z.string().regex(/^operator:[0-9a-f-]{36}$/i),
  direction: z.enum(["inbound_operator", "outbound_operator"]),
  remotePhone: z.string().min(2).max(40),
  event: z.enum(["ringing", "answered", "ended", "failed"]),
  durationSeconds: z.number().int().min(0).max(24 * 60 * 60).optional().default(0),
  summary: z.string().max(1000).optional().default(""),
});

export const recordOperatorCallEvent = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) => operatorCallEvent.parse(data))
  .handler(async ({ data, context }) => {
    const admin = supabaseAdmin as any;
    const db = context.supabase as any;
    const { data: config } = await db
      .from("telephony_configs")
      .select("ovh_number")
      .eq("business_id", context.userId)
      .maybeSingle();
    const line = normalizePhone(config?.ovh_number);
    const remote = normalizePhone(data.remotePhone) || cleanText(data.remotePhone, 40);
    const now = new Date().toISOString();

    if (data.event === "ringing") {
      const outbound = data.direction === "outbound_operator";
      const { error } = await admin.from("calls").upsert(
        {
          call_sid: data.callSid,
          business_id: context.userId,
          direction: data.direction,
          from_number: outbound ? line : remote,
          to_number: outbound ? remote : line,
          status: "sonnerie",
          summary: data.summary || "Appel opérateur navigateur",
          started_at: now,
        },
        { onConflict: "call_sid" },
      );
      return error
        ? { ok: false as const, message: "Journalisation impossible." }
        : { ok: true as const, message: "" };
    }

    const patch: Record<string, unknown> =
      data.event === "answered"
        ? { status: "en_cours" }
        : data.event === "ended"
          ? {
              status: /transf[eé]r/i.test(data.summary) ? "transfere" : "repondu",
              ended_at: now,
              duration_seconds: data.durationSeconds,
              summary: data.summary || "Appel répondu et terminé",
            }
          : {
              status: classifyOperatorFailure(data.summary || ""),
              ended_at: now,
              duration_seconds: data.durationSeconds,
              summary: data.summary || "Appel opérateur non connecté",
            };
    const { error } = await admin
      .from("calls")
      .update(patch)
      .eq("call_sid", data.callSid)
      .eq("business_id", context.userId);

    if (
      !error &&
      data.event === "ended" &&
      data.direction === "outbound_operator"
    ) {
      try {
        const { isFrenchMobileNumber } = await import("@/lib/usage.server");
        if (isFrenchMobileNumber(remote)) {
          const { maybeAutoRechargeMobileMinutes } = await import("@/lib/stripe.server");
          await maybeAutoRechargeMobileMinutes(context.userId);
        }
      } catch (rechargeError) {
        console.warn(
          "[call-center] auto recharge unavailable",
          rechargeError instanceof Error ? rechargeError.message : rechargeError,
        );
      }
    }

    return error
      ? { ok: false as const, message: "Mise à jour de l'historique impossible." }
      : { ok: true as const, message: "" };
  });

// Réception IA : activée → l'agent IA décroche ; désactivée → le poste
// opérateur sonne (l'IA ne reprend que si personne ne répond).
export const getAiReception = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("telephony_configs")
      .select("ai_enabled")
      .eq("business_id", context.userId)
      .maybeSingle();
    return { enabled: data?.ai_enabled !== false };
  });

export const setAiReception = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data) => z.object({ enabled: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("telephony_configs")
      .upsert({ business_id: context.userId, ai_enabled: data.enabled }, { onConflict: "business_id" });
    if (error) throw new Error("Impossible d'enregistrer le réglage IA");
    return { enabled: data.enabled };
  });
