import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { oliviaQuotePricing } from "@/lib/olivia-pricing";

const fields = z.object({
  product_summary: z.string().trim().max(2500),
  features: z.string().trim().max(4000),
  faq: z.string().trim().max(6000),
  objections: z.string().trim().max(4000),
  language_instructions: z.string().trim().max(2500),
}).refine((v) => Object.values(v).join("").length <= 15000, "Contexte trop long");

const db = () => (supabaseAdmin as any).from("olivia_sales_context");

export const getOliviaSalesContext = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { data, error } = await db().select("*").eq("id", 1).single();
    if (error) throw new Error("Contexte Olivia indisponible : " + error.message);
    return { context: data, pricing: oliviaQuotePricing() };
  });

export const saveOliviaSalesContext = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((data: unknown) => fields.parse(data))
  .handler(async ({ data }) => {
    const { data: saved, error } = await db().upsert({
      id: 1,
      ...data,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" }).select("*").single();
    if (error) throw new Error("Enregistrement du contexte impossible : " + error.message);
    return { ok: true as const, context: saved };
  });
