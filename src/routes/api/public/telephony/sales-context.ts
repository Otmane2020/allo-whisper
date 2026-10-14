import { createFileRoute } from "@tanstack/react-router";
import { validGatewaySecret } from "@/lib/voice-tool-validation";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { oliviaSalesPlans } from "@/lib/olivia-pricing";

const customerEditorial = (value: unknown) => String(value ?? "")
  .split(/\n+/)
  .filter((line) => !/\bovh(?:cloud)?\b|offre\s+découverte|offre\s+entreprise\+?|ligne.{0,60}\d+[,.]\d{2}\s*€|(?:tarif|prix|coût)\s+(?:de la\s+)?ligne/i.test(line))
  .join("\n");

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
          version: 1,
          updatedAt: data.updated_at,
          product: { name: "AlloClient", spokenName: "Allô Client", site: "https://alloclient.fr", pricingPath: "/#tarifs" },
          plans: oliviaSalesPlans(),
          editorial: {
            product_summary: customerEditorial(data.product_summary),
            features: customerEditorial(data.features),
            faq: customerEditorial(data.faq),
            objections: customerEditorial(data.objections),
            language_instructions: customerEditorial(data.language_instructions),
          },
        }, { headers: { "Cache-Control": "no-store, private" } });
      },
    },
  },
});
