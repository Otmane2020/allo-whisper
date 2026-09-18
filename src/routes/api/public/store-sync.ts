import { createFileRoute } from "@tanstack/react-router";
import { validGatewaySecret } from "@/lib/voice-tool-validation";
export const Route = createFileRoute("/api/public/store-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
        if (!validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"])) {
          if (!/^[a-f0-9]{128}$/.test(token))
            return Response.json({ error: "Non autorisé" }, { status: 401 });
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: consumed, error } = await supabaseAdmin.rpc("consume_store_sync_token", {
            p_token: token,
          });
          if (error)
            return Response.json({ error: "Authentification du planificateur indisponible", code: error.code }, { status: 503 });
          if (!consumed) return Response.json({ error: "Non autorisé" }, { status: 401 });
        }
        const { runStoreSyncBatch, prepareStoreSync } = await import("@/lib/store-sync.server");
        try {
          await prepareStoreSync();
        } catch {
          return Response.json({ error: "Planification indisponible" }, { status: 503 });
        }
        let processed = 0,
          failed = 0;
        // Keep execution bounded; checkpoints make the next minute resume safely.
        for (let i = 0; i < 3; i++) {
          try {
            const result = await runStoreSyncBatch();
            if (!result.processed) break;
            processed++;
          } catch {
            failed++;
          }
        }
        return Response.json({ processed, failed }, { status: failed ? 207 : 200 });
      },
    },
  },
});
