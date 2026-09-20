import { createMiddleware } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Réservé aux comptes superadmin AlloClient. Compose `requireSupabaseAuth`
 * (authentification classique) puis vérifie `profiles.is_superadmin` via le
 * client service-role, qui contourne les RLS. Aucune policy publique
 * n'existe sur `profiles.is_superadmin` : ce contrôle passe systématiquement
 * par le serveur.
 */
export const requireSuperAdmin = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("is_superadmin")
      .eq("id", context.userId)
      .maybeSingle();

    if (error || !data?.is_superadmin) {
      throw new Error("Unauthorized: superadmin access required");
    }

    return next({ context });
  });
