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


export type LineActivationRequestRow = {
  businessId: string;
  companyName: string | null;
  email: string | null;
  provisioningStatus: string;
  numberMode: string | null;
  requestedPrefix: string | null;
  existingNumber: string | null;
  connectionMode: string | null;
  lineNumber: string | null;
  submittedAt: string | null;
};

/** File opérationnelle des demandes de ligne. */
export const listLineActivationRequests = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { data, error } = await supabaseAdmin
      .from("telephony_configs")
      .select(
        "business_id,provisioning_status,requested_number_mode,requested_prefix,existing_number,connection_mode,ovh_number,line_request_submitted_at",
      )
      .neq("provisioning_status", "not_requested")
      .order("line_request_submitted_at", { ascending: false, nullsFirst: false })
      .limit(200);

    if (error) {
      console.error("[superadmin] lecture demandes de ligne impossible", error.message);
      return { ok: false as const, requests: [] as LineActivationRequestRow[] };
    }

    type LineRow = {
      business_id: string;
      provisioning_status: string;
      requested_number_mode: string | null;
      requested_prefix: string | null;
      existing_number: string | null;
      connection_mode: string | null;
      ovh_number: string | null;
      line_request_submitted_at: string | null;
    };

    const rows = (data ?? []) as LineRow[];
    const businessIds = [...new Set(rows.map((row) => row.business_id))];
    const profileMap = new Map<string, { company_name: string | null; email: string | null }>();

    if (businessIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabaseAdmin
        .from("profiles")
        .select("id,company_name,email")
        .in("id", businessIds);
      if (profilesError) {
        console.error("[superadmin] lecture profils demandes de ligne", profilesError.message);
      } else {
        for (const profile of profiles ?? []) {
          profileMap.set(profile.id, {
            company_name: profile.company_name,
            email: profile.email,
          });
        }
      }
    }

    const requests: LineActivationRequestRow[] = rows.map((row) => {
      const profile = profileMap.get(row.business_id);
      return {
        businessId: row.business_id,
        companyName: profile?.company_name ?? null,
        email: profile?.email ?? null,
        provisioningStatus: row.provisioning_status,
        numberMode: row.requested_number_mode,
        requestedPrefix: row.requested_prefix,
        existingNumber: row.existing_number,
        connectionMode: row.connection_mode,
        lineNumber: row.ovh_number,
        submittedAt: row.line_request_submitted_at,
      };
    });

    return { ok: true as const, requests };
  });
