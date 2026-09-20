import { createServerFn } from "@tanstack/react-start";

import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PublicDemoCallRow = {
  id: string;
  phone: string;
  ip: string;
  status: string;
  message: string;
  requestedAt: string;
};

/**
 * Historique des appels de démo publique déclenchés depuis la landing page
 * (bouton « Je teste l'IA »), pour suivi de la prospection. Réservé aux
 * comptes superadmin.
 */
export const listPublicDemoCalls = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { data, error } = await supabaseAdmin
      .from("public_demo_calls")
      .select("id, phone, ip, status, message, requested_at")
      .order("requested_at", { ascending: false })
      .limit(200);

    if (error) {
      console.error("[superadmin] lecture public_demo_calls impossible", error.message);
      return { ok: false as const, calls: [] as PublicDemoCallRow[] };
    }

    type Row = {
      id: string;
      phone: string;
      ip: string;
      status: string;
      message: string;
      requested_at: string;
    };
    const calls: PublicDemoCallRow[] = ((data ?? []) as Row[]).map((row) => ({
      id: row.id,
      phone: row.phone,
      ip: row.ip,
      status: row.status,
      message: row.message,
      requestedAt: row.requested_at,
    }));

    return { ok: true as const, calls };
  });
