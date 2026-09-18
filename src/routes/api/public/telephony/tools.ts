import { createFileRoute } from "@tanstack/react-router";
import {
  validGatewaySecret,
  voiceToolRequest,
  validateToolArgs,
} from "@/lib/voice-tool-validation";
const buckets = new Map<string, { at: number; count: number }>();
export const Route = createFileRoute("/api/public/telephony/tools")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const header = request.headers.get("authorization") ?? "";
        const token = header.startsWith("Bearer ") ? header.slice(7) : "";
        if (!validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]))
          return Response.json({ error: "Non autorisé" }, { status: 401 });
        try {
          const raw = await request.text();
          if (raw.length > 10000)
            return Response.json({ error: "Requête trop volumineuse" }, { status: 413 });
          const input = voiceToolRequest.parse(JSON.parse(raw));
          const args = validateToolArgs(input.name, input.args);
          const now = Date.now();
          for (const [key, value] of buckets) if (now - value.at > 60000) buckets.delete(key);
          const key = input.business_id,
            bucket = buckets.get(key) ?? { at: now, count: 0 };
          buckets.set(key, bucket);
          if (++bucket.count > 120)
            return Response.json({ error: "Limite atteinte" }, { status: 429 });
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("voice_tool", {
            p_business: input.business_id,
            p_call: input.call_id,
            p_name: input.name,
            p_args: args,
          });
          if (error)
            return Response.json(
              { error: "Outil indisponible ou appel non autorisé" },
              { status: 503 },
            );
          return Response.json({ ok: true, result: data });
        } catch {
          return Response.json({ error: "Paramètres invalides" }, { status: 400 });
        }
      },
    },
  },
});
