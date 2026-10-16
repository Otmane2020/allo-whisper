import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { shopifyGraphql, type StoreRow } from "@/lib/stores.functions";
import { plainPage, productRows, SYNC_QUERIES, SYNC_PRODUCTS_SAFE_QUERY, type SyncResource } from "@/lib/store-sync-data";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";

let configuredAt = 0;
export async function prepareStoreSync() {
  if (Date.now() - configuredAt < 300000) return true;
  const secret = process.env["VOICE_GATEWAY_SECRET"];
  // Preview environments may omit the shared secret although production cron is configured.
  const { data: enabled, error } = await supabaseAdmin.rpc("configure_store_sync", {
    p_secret: secret ?? null,
  } as never);
  if (error) throw new Error("La planification de la synchronisation est indisponible.");
  if (enabled) configuredAt = Date.now();
  return enabled === true;
}
export async function getSyncStates(client: SupabaseClient<Database>, ids: string[]) {
  if (!ids.length) return {};
  const { data, error } = await client
    .from("store_sync_states")
    .select("store_id,status,counts,last_synced_at,last_error")
    .in("store_id", ids);
  if (error) throw new Error("Le suivi de synchronisation est indisponible.");
  return Object.fromEntries((data ?? []).map((row) => [row.store_id, row]));
}

/** Each invocation handles one durable batch. A DB lease prevents concurrent imports. */
export async function runStoreSyncBatch(id?: string) {
  const { data, error } = await supabaseAdmin.rpc("claim_store_sync", {
    p_store: id ?? null,
  } as never);
  if (error) throw new Error("Impossible de démarrer la synchronisation.");
  if (!data) return { processed: false };
  const state = data as {
    store_id: string;
    user_id: string;
    phase: SyncResource;
    cursor_value: string | null;
    lease_id: string;
  };
  try {
    const { data: store, error: storeError } = await supabaseAdmin
      .from("stores")
      .select("*")
      .eq("id", state.store_id)
      .eq("user_id", state.user_id)
      .single();
    if (storeError || !store || store.platform !== "shopify")
      throw new Error("Boutique indisponible.");
    const phases = (["products", "orders", "pages"] as const).filter((p) => store[`access_${p}`]);
    const allowed = phases.includes(state.phase);
    const phaseIndex = ["products", "orders", "pages"].indexOf(state.phase);
    const next =
      phases.find((p) => ["products", "orders", "pages"].indexOf(p) > phaseIndex) ?? null;
    let rows: Record<string, Json | undefined>[] = [],
      cursor: string | null = null,
      more = false;
    if (allowed) {
      let result: Record<string, unknown>;
      try {
        result = await shopifyGraphql(store as StoreRow, SYNC_QUERIES[state.phase], {
          after: state.cursor_value,
        });
      } catch (cause) {
        // Sans scope read_inventory, continuer à synchroniser les produits sans prétendre connaître le stock.
        const reason = cause instanceof Error ? cause.message : "";
        if (state.phase !== "products" || !/inventoryitem|read_inventory|access denied|permission/i.test(reason)) throw cause;
        result = await shopifyGraphql(store as StoreRow, SYNC_PRODUCTS_SAFE_QUERY, {
          after: state.cursor_value,
        });
      }
      const connection = result[state.phase === "products" ? "productVariants" : state.phase] as
        | { pageInfo?: { endCursor?: string | null; hasNextPage?: boolean }; nodes?: unknown[] }
        | undefined;
      if (!connection?.pageInfo || !Array.isArray(connection.nodes))
        throw new Error("Réponse de synchronisation incomplète.");
      cursor = connection.pageInfo.endCursor ?? null;
      more = connection.pageInfo.hasNextPage === true;
      if (more && (!cursor || cursor === state.cursor_value))
        throw new Error("Shopify n'a pas fourni de curseur de reprise valide.");
      if (state.phase === "products")
        rows = productRows(connection.nodes as Parameters<typeof productRows>[0], state.store_id, String((result["shop"] as { currencyCode?: unknown })?.currencyCode ?? "EUR"));
      else if (state.phase === "pages")
        rows = (connection.nodes as Record<string, unknown>[]).map((p) => ({
          id: `${state.store_id}:${p["id"]}`,
          title: String(p["title"]).slice(0, 200),
          body: plainPage(p["body"]),
        }));
      else
        rows = (connection.nodes as Record<string, unknown>[])
          .filter((o) => o["email"] && o["name"])
          .map((o) => ({
            reference: String(o["name"]).slice(0, 100),
            identity_hash: createHash("sha256")
              .update(String(o["email"]).trim().toLowerCase())
              .digest("hex"),
            status: `${o["displayFulfillmentStatus"]} · ${o["displayFinancialStatus"]}`,
          }));
    }
    const { data: applied, error: applyError } = await supabaseAdmin.rpc("apply_store_sync", {
      p_store: state.store_id,
      p_lease: state.lease_id,
      p_rows: rows,
      p_cursor: cursor,
      p_more: more,
      p_next: next,
    } as never);
    if (applyError || !applied)
      throw new Error("Le lot n'a pas pu être enregistré. Il sera retenté.");
    return {
      processed: true,
      resource: state.phase,
      imported: rows.length,
      more: more || next !== null,
    };
  } catch (cause) {
    // Never persist raw provider responses: they can contain credentials or customer data.
    await supabaseAdmin
      .from("store_sync_states")
      .update({
        status: "error",
        last_error:
          "Synchronisation interrompue. Vérifiez les accès de l'app ; reprise automatique dans 5 minutes.",
        lease_id: null,
        lease_until: null,
        next_run_at: new Date(Date.now() + 300000).toISOString(),
      })
      .eq("store_id", state.store_id)
      .eq("lease_id", state.lease_id);
    throw cause;
  }
}
