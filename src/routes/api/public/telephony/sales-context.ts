import { createFileRoute } from "@tanstack/react-router";
import { validGatewaySecret } from "@/lib/voice-tool-validation";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { oliviaQuotePricing, safeOliviaEditorial } from "@/lib/olivia-pricing";

export const Route = createFileRoute("/api/public/telephony/sales-context")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        if (!validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"])) {
          return Response.json({ ok: false, error: "Non autorisé" }, { status: 401 });
        }
        const { data, error } = await (supabaseAdmin as any)
          .from("olivia_sales_context")
          .select("product_summary,features,faq,objections,language_instructions,updated_at")
          .eq("id", 1)
          .single();
        if (error || !data) {
          return Response.json({ ok: false, error: "Contexte commercial temporairement indisponible" }, { status: 503 });
        }
        return Response.json({
          ok: true,
          version: 2,
          updatedAt: data.updated_at,
          product: { name: "AlloClient", spokenName: "Allô Client", site: "https://alloclient.fr", pricingPath: "/#tarifs" },
          pricing: oliviaQuotePricing(),
          editorial: {
            product_summary: safeOliviaEditorial(data.product_summary, 2500),
            features: safeOliviaEditorial(data.features, 4000),
            faq: safeOliviaEditorial(data.faq, 6000),
            objections: safeOliviaEditorial(data.objections, 4000),
            language_instructions: safeOliviaEditorial(data.language_instructions, 2500),
          },
        }, { headers: { "Cache-Control": "no-store, private" } });
      },
    },
  },
});
