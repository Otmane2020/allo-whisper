import { createServerFn } from "@tanstack/react-start";
import { createHash } from "node:crypto";
import { z } from "zod";
import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";
const resources = z
  .object({
    products: z
      .array(
        z
          .object({
            id: z.string().min(1).max(200),
            title: z.string().min(1).max(300),
            category: z.string().max(300).default(""),
            description: z.string().max(4000).default(""),
            attributes: z
              .record(z.string(), z.union([z.string().max(500), z.number(), z.boolean()]))
              .default({}),
            price: z.number().nonnegative().nullable(),
            currency: z.string().length(3).default("EUR"),
            stock: z.number().int().nonnegative().nullable(),
          })
          .strict(),
      )
      .max(500)
      .default([]),
    orders: z
      .array(
        z
          .object({
            reference: z.string().min(1).max(100),
            identity: z.string().min(3).max(200),
            status: z.string().min(1).max(300),
            delivery_estimate: z.string().max(300).nullable().default(null),
          })
          .strict(),
      )
      .max(500)
      .default([]),
  })
  .strict()
  .refine((data) => JSON.stringify(data).length <= 500000, "Import trop volumineux");
export const importVoiceResources = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) => resources.parse(input))
  .handler(async ({ data, context }) => {
    const orders = data.orders.map(({ identity, ...rest }) => ({
      ...rest,
      identity_hash: createHash("sha256").update(identity.trim().toLowerCase()).digest("hex"),
    }));
    const { data: result, error } = await context.supabase.rpc("voice_import_resources", {
      p_products: data.products,
      p_orders: orders,
    });
    if (error)
      throw new Error("Import impossible. Aucun secret ni détail d'identité n'est journalisé.");
    return result;
  });
