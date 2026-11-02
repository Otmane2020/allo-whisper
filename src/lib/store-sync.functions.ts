import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";
export const syncStore = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: store, error } = await supabaseAdmin
      .from("stores")
      .select("id,platform,status")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (error || !store) throw new Error("Boutique introuvable.");
    if (store.platform !== "shopify")
      throw new Error("La synchronisation automatique est disponible pour Shopify.");
    if (store.status !== "connected")
      throw new Error("Testez d'abord la connexion de la boutique.");
    const { prepareStoreSync, runStoreSyncBatch } = await import("@/lib/store-sync.server");
    await prepareStoreSync();
    await supabaseAdmin
      .from("store_sync_states")
      .update({ next_run_at: new Date().toISOString() })
      .eq("store_id", store.id)
      .eq("user_id", context.userId);
    return await runStoreSyncBatch(store.id);
  });
