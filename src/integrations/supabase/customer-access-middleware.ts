import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { readCustomerAccess } from "@/lib/customer-access.server";

/** Server-side guard: hiding a link alone must never unlock paid resources. */
export const requireApprovedStandard = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    const access = await readCustomerAccess(context.userId);
    if (!access.standardEnabled) throw new Error("Accès réservé aux devis acceptés et aux comptes activés.");
    return next({ context });
  });

export const requireApprovedProspection = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    const access = await readCustomerAccess(context.userId);
    if (!access.prospectionEnabled) throw new Error("Prospection : devis en attente de validation.");
    return next({ context });
  });
