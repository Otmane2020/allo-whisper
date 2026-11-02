import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";
import { shopifyAuthError } from "@/lib/shopify-auth-errors";

export type StorePlatform = "shopify" | "woocommerce" | "prestashop";

export type StoreResource = "orders" | "products" | "pages";

export type StoreRow = {
  id: string;
  platform: StorePlatform;
  name: string;
  domain: string;
  api_key: string | null;
  api_secret: string | null;
  access_orders: boolean;
  access_products: boolean;
  access_pages: boolean;
  access_write: boolean;
  api_version: string;
  status: string;
  last_checked_at: string | null;
  last_error: string | null;
  sync?: {
    status: string;
    counts: Record<string, number>;
    last_synced_at: string | null;
    last_error: string | null;
  } | null;
  automatic_sync?: boolean;
};

/** Version de l'API Admin Shopify utilisée par défaut (GraphQL, cycle 2026). */
export const SHOPIFY_API_VERSION = "2026-01";

export type StoreItem = {
  id: string;
  title: string;
  subtitle: string;
  detail: string;
};

const platformSchema = z.enum(["shopify", "woocommerce", "prestashop"]);
const shopifyTokens = new Map<
  string,
  { id: string; secret: string; token: string; expires: number }
>();

function cleanDomain(domain: string) {
  return domain
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
}

function asText(value: unknown, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

async function fetchJson(url: string, headers: Record<string, string> = {}) {
  const response = await fetch(url, { headers: { Accept: "application/json", ...headers } });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`La boutique a répondu ${response.status} : ${body.slice(0, 180)}`);
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error("La boutique n'a pas renvoyé de données lisibles (réponse non JSON).");
  }
}

function pickArray(payload: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (payload && typeof payload === "object") {
    for (const key of keys) {
      const value = (payload as Record<string, unknown>)[key];
      if (Array.isArray(value)) return value as Record<string, unknown>[];
    }
  }
  return [];
}

/**
 * Appel de l'API Admin Shopify en GraphQL (l'API REST Admin est héritée depuis
 * 2025 : les nouvelles apps doivent utiliser GraphQL).
 */
export async function shopifyGraphql(
  store: Pick<StoreRow, "domain" | "api_key" | "api_secret" | "api_version">,
  query: string,
  variables: Record<string, unknown> = {},
) {
  const domain = cleanDomain(store.domain);
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain))
    throw new Error("Utilisez le domaine officiel de votre boutique : nom.myshopify.com.");
  const version = store.api_version || SHOPIFY_API_VERSION;
  let token = (store.api_key ?? "").trim();
  // Legacy tokens remain supported; Dev Dashboard credentials never go to the browser.
  if (store.api_secret && !token.startsWith("shpat_")) {
    const cached = shopifyTokens.get(domain);
    if (
      cached &&
      cached.id === token &&
      cached.secret === store.api_secret &&
      cached.expires > Date.now()
    ) {
      token = cached.token;
    } else {
      const auth = await fetch(`https://${domain}/admin/oauth/access_token`, {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: token,
          client_secret: store.api_secret.trim(),
        }),
      });
      if (!auth.ok)
        throw new Error(shopifyAuthError(auth.status, await auth.json().catch(() => null)));
      const credentials = (await auth.json()) as { access_token?: string; expires_in?: number };
      if (!credentials.access_token || !credentials.expires_in)
        throw new Error("Shopify n'a pas fourni de jeton valide.");
      for (const [key, value] of shopifyTokens)
        if (value.expires <= Date.now()) shopifyTokens.delete(key);
      if (shopifyTokens.size >= 100) shopifyTokens.clear();
      shopifyTokens.set(domain, {
        id: token,
        secret: store.api_secret,
        token: credentials.access_token,
        expires: Date.now() + Math.max(0, credentials.expires_in - 120) * 1000,
      });
      token = credentials.access_token;
    }
  } else if (!token.startsWith("shpat_"))
    throw new Error(
      "Renseignez le Client ID et le Client Secret de votre app Shopify, ou le jeton d'une ancienne app.",
    );
  const response = await fetch(`https://${domain}/admin/api/${version}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-Shopify-Access-Token": token,
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10000),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(
      `Shopify a répondu HTTP ${response.status}. Vérifiez les autorisations de l'app.`,
    );
  }
  let payload: { data?: Record<string, unknown>; errors?: { message: string }[] };
  try {
    payload = JSON.parse(body);
  } catch {
    throw new Error("Shopify n'a pas renvoyé de données lisibles (réponse non JSON).");
  }
  if (payload.errors?.length) {
    throw new Error(
      payload.errors
        .map((e) => e.message)
        .join(" · ")
        .slice(0, 300),
    );
  }
  return payload.data ?? {};
}

const SHOPIFY_QUERIES: Record<StoreResource, string> = {
  orders: `query { orders(first: 20, reverse: true) { nodes { id name createdAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } } } }`,
  products: `query { products(first: 20, sortKey: UPDATED_AT, reverse: true) { nodes { id title status handle updatedAt } } }`,
  pages: `query { pages(first: 20) { nodes { id title handle updatedAt } } }`,
};

async function readResource(
  store: Pick<StoreRow, "platform" | "domain" | "api_key" | "api_secret" | "api_version">,
  resource: StoreResource,
): Promise<StoreItem[]> {
  const domain = cleanDomain(store.domain);
  const key = store.api_key ?? "";
  const secret = store.api_secret ?? "";

  if (store.platform === "shopify") {
    const data = await shopifyGraphql(store, SHOPIFY_QUERIES[resource]);
    const nodes = ((data[resource] as { nodes?: Record<string, unknown>[] } | undefined)?.nodes ??
      []) as Record<string, unknown>[];
    return nodes.map((row) => {
      const money = (row["totalPriceSet"] as { shopMoney?: { amount?: unknown; currencyCode?: unknown } } | undefined)?.shopMoney;
      return ({
      id: asText(row["id"]),
      title: resource === "orders" ? `Commande ${asText(row["name"])}` : asText(row["title"]),
      subtitle:
        resource === "orders"
          ? `${asText(money?.amount)} ${asText(money?.currencyCode, "")} · ${asText(row["displayFinancialStatus"])} · ${asText(row["displayFulfillmentStatus"])}`
          : resource === "products"
            ? asText(row["status"])
            : asText(row["handle"]),
      detail: asText(row["createdAt"] ?? row["updatedAt"]),
      });
    });
  }

  if (store.platform === "woocommerce") {
    const auth = `consumer_key=${encodeURIComponent(key)}&consumer_secret=${encodeURIComponent(secret)}`;
    const url =
      resource === "pages"
        ? `https://${domain}/wp-json/wp/v2/pages?per_page=20`
        : `https://${domain}/wp-json/wc/v3/${resource}?per_page=20&${auth}`;
    const rows = pickArray(await fetchJson(url), []);
    return rows.map((row) => ({
      id: asText(row["id"]),
      title:
        resource === "orders"
          ? `Commande #${asText(row["number"] ?? row["id"])}`
          : resource === "products"
            ? asText(row["name"])
            : asText((row["title"] as Record<string, unknown> | undefined)?.["rendered"]),
      subtitle:
        resource === "orders"
          ? `${asText(row["total"])} ${asText(row["currency"], "")} · ${asText(row["status"])}`
          : resource === "products"
            ? `${asText(row["price"])} · ${asText(row["stock_status"])}`
            : asText(row["slug"]),
      detail: asText(row["date_created"] ?? row["date"] ?? row["modified"]),
    }));
  }

  const resourcePath = resource === "pages" ? "content" : resource;
  const display =
    resource === "orders" ? "[id,reference,total_paid,current_state,date_add]" : "full";
  const payload = await fetchJson(
    `https://${domain}/api/${resourcePath}?ws_key=${encodeURIComponent(key)}&output_format=JSON&display=${display}&limit=20`,
  );
  const rows = pickArray(payload, [resourcePath, resource]);
  return rows.map((row) => ({
    id: asText(row["id"]),
    title:
      resource === "orders"
        ? `Commande ${asText(row["reference"] ?? row["id"])}`
        : asText(row["name"] ?? row["meta_title"] ?? row["title"] ?? row["id"]),
    subtitle:
      resource === "orders"
        ? `${asText(row["total_paid"])} € · état ${asText(row["current_state"])}`
        : asText(row["price"] ?? row["link_rewrite"] ?? ""),
    detail: asText(row["date_add"] ?? row["date_upd"]),
  }));
}

export const listStores = createServerFn({ method: "GET" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    // Store credentials are intentionally revoked from authenticated users.
    // Read the safe projection through a SECURITY DEFINER RPC instead of requiring
    // a service-role key in the TanStack preview/runtime.
    const { data, error } = await context.supabase.rpc("list_my_stores_safe" as never);
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as Array<
      Omit<StoreRow, "api_key" | "api_secret" | "sync" | "automatic_sync">
    >;
    const { prepareStoreSync, getSyncStates } = await import("@/lib/store-sync.server");
    const automatic = await prepareStoreSync().catch(() => false);
    const sync = await getSyncStates(
      context.supabase,
      rows.map((row) => row.id),
    ).catch(() => ({}) as Record<string, never>);

    return rows.map((row) => ({
      ...row,
      api_key: null,
      api_secret: null,
      sync: sync[row.id] ?? null,
      automatic_sync: row.platform === "shopify" && automatic,
    })) as StoreRow[];
  });

export const saveStore = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        platform: platformSchema,
        name: z.string().min(1).max(120),
        domain: z.string().min(3).max(200),
        apiKey: z.string().max(500),
        apiSecret: z.string().max(500),
        accessOrders: z.boolean(),
        accessProducts: z.boolean(),
        accessPages: z.boolean(),
        accessWrite: z.boolean().optional(),
        apiVersion: z.string().max(20).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const payload = {
      user_id: context.userId,
      platform: data.platform,
      name: data.name,
      domain: cleanDomain(data.domain),
      ...(!data.id || data.apiKey ? { api_key: data.apiKey || null } : {}),
      ...(!data.id || data.apiKey || data.apiSecret ? { api_secret: data.apiSecret || null } : {}),
      access_orders: data.accessOrders,
      access_products: data.accessProducts,
      access_pages: data.accessPages,
      access_write: data.accessWrite ?? false,
      api_version: data.apiVersion || SHOPIFY_API_VERSION,
    };

    if (data.id) {
      const { error } = await db.from("stores").update(payload).eq("id", data.id).eq("user_id", context.userId);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }

    const { data: inserted, error } = await db
      .from("stores")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: inserted.id };
  });

export const deleteStore = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db.from("stores").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const testStore = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: store, error } = await db
      .from("stores")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (error || !store) throw new Error(error?.message ?? "Boutique introuvable");

    const typed = store as StoreRow;
    const resource: StoreResource = typed.access_orders
      ? "orders"
      : typed.access_products
        ? "products"
        : "pages";

    try {
      const items = await readResource(typed, resource);
      await db
        .from("stores")
        .update({
          status: "connected",
          last_checked_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", typed.id);
      if (typed.platform === "shopify") {
        const { prepareStoreSync, runStoreSyncBatch } = await import("@/lib/store-sync.server");
        await prepareStoreSync().catch(() => false);
        await runStoreSyncBatch(typed.id).catch(() => ({ processed: false }));
      }
      return { ok: true as const, count: items.length, resource };
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Connexion impossible";
      await db
        .from("stores")
        .update({ status: "error", last_checked_at: new Date().toISOString(), last_error: message })
        .eq("id", typed.id);
      return { ok: false as const, message, resource };
    }
  });

export const readStoreResource = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        resource: z.enum(["orders", "products", "pages"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: store, error } = await db
      .from("stores")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (error || !store) throw new Error(error?.message ?? "Boutique introuvable");

    const typed = store as StoreRow;
    const allowed =
      (data.resource === "orders" && typed.access_orders) ||
      (data.resource === "products" && typed.access_products) ||
      (data.resource === "pages" && typed.access_pages);
    if (!allowed) {
      return {
        ok: false as const,
        message: "Accès non autorisé pour cette ressource.",
        items: [] as StoreItem[],
      };
    }

    try {
      const items = await readResource(typed, data.resource);
      return { ok: true as const, message: "", items };
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Lecture impossible";
      return { ok: false as const, message, items: [] as StoreItem[] };
    }
  });

/**
 * Écrit un commentaire (note interne) sur une commande de la boutique.
 * Shopify : mutation GraphQL orderUpdate. WooCommerce : note de commande.
 * PrestaShop : non pris en charge (webservice en lecture).
 */
export const addOrderComment = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        orderId: z.string().min(1).max(200),
        comment: z.string().min(1).max(2000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: store, error } = await db
      .from("stores")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (error || !store) throw new Error(error?.message ?? "Boutique introuvable");

    const typed = store as StoreRow;
    if (!typed.access_write) {
      return { ok: false as const, message: "L'écriture est désactivée pour cette boutique." };
    }
    if (!typed.access_orders) {
      return {
        ok: false as const,
        message: "L'accès aux commandes est désactivé pour cette boutique.",
      };
    }

    try {
      if (typed.platform === "shopify") {
        const gid = data.orderId.startsWith("gid://")
          ? data.orderId
          : `gid://shopify/Order/${data.orderId}`;
        const current = await shopifyGraphql(
          typed,
          `query($id: ID!) { order(id: $id) { id note } }`,
          { id: gid },
        );
        const previous = ((current["order"] as { note?: string | null } | undefined)?.note) ?? "";
        const note = previous ? `${previous}\n${data.comment}` : data.comment;
        const result = await shopifyGraphql(
          typed,
          `mutation($input: OrderInput!) { orderUpdate(input: $input) { order { id note } userErrors { field message } } }`,
          { input: { id: gid, note } },
        );
        const errors = ((result["orderUpdate"] as { userErrors?: { message: string }[] } | undefined)?.userErrors ?? []);
        if (errors.length)
          return { ok: false as const, message: errors.map((e) => e.message).join(" · ") };
        return { ok: true as const, message: "Commentaire ajouté à la commande Shopify." };
      }

      if (typed.platform === "woocommerce") {
        const domain = cleanDomain(typed.domain);
        const auth = `consumer_key=${encodeURIComponent(typed.api_key ?? "")}&consumer_secret=${encodeURIComponent(typed.api_secret ?? "")}`;
        const response = await fetch(
          `https://${domain}/wp-json/wc/v3/orders/${encodeURIComponent(data.orderId)}/notes?${auth}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ note: data.comment, customer_note: false }),
          },
        );
        const body = await response.text();
        if (!response.ok) {
          return {
            ok: false as const,
            message: `La boutique a répondu ${response.status} : ${body.slice(0, 180)}`,
          };
        }
        return { ok: true as const, message: "Note ajoutée à la commande WooCommerce." };
      }

      return {
        ok: false as const,
        message: "PrestaShop : l'ajout de commentaire n'est pas pris en charge pour le moment.",
      };
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Écriture impossible";
      return { ok: false as const, message };
    }
  });
