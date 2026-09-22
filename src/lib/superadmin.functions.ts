import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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


export type ProspectConversationRow = {
  callSid: string;
  phone: string;
  purpose: string;
  status: string;
  summary: string;
  startedAt: string;
  durationSeconds: number | null;
  prospectId: string | null;
  transcript: { role: "caller" | "assistant"; content: string; createdAt: string }[];
};

/** Conversations Olivia issues de la landing page et de la prospection. */
export const listProspectConversationHistory = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { data: events, error: eventsError } = await supabaseAdmin
      .from("voice_learning_events")
      .select("call_id,call_purpose,prospect_id,created_at")
      .eq("event_type", "call_started")
      .in("call_purpose", ["public_prospecting", "cold_prospecting"])
      .order("created_at", { ascending: false })
      .limit(200);

    if (eventsError) {
      console.error("[superadmin] lecture historique conversations impossible", eventsError.message);
      return { ok: false as const, calls: [] as ProspectConversationRow[] };
    }

    const uniqueEvents = Array.from(
      new Map((events ?? []).map((event) => [event.call_id, event])).values(),
    );
    const callSids = uniqueEvents.map((event) => event.call_id);
    if (!callSids.length) return { ok: true as const, calls: [] as ProspectConversationRow[] };

    const [{ data: calls, error: callsError }, { data: messages, error: messagesError }] =
      await Promise.all([
        supabaseAdmin
          .from("calls")
          .select("call_sid,from_number,to_number,status,summary,started_at,duration_seconds")
          .in("call_sid", callSids),
        supabaseAdmin
          .from("call_messages")
          .select("call_sid,role,content,created_at")
          .in("call_sid", callSids)
          .order("created_at", { ascending: true }),
      ]);

    if (callsError || messagesError) {
      console.error(
        "[superadmin] chargement conversations impossible",
        callsError?.message ?? messagesError?.message,
      );
      return { ok: false as const, calls: [] as ProspectConversationRow[] };
    }

    const callsBySid = new Map((calls ?? []).map((call) => [call.call_sid, call]));
    const callsResult: ProspectConversationRow[] = uniqueEvents.map((event) => {
      const call = callsBySid.get(event.call_id);
      return {
        callSid: event.call_id,
        phone: call?.to_number ?? call?.from_number ?? "—",
        purpose: event.call_purpose ?? "public_prospecting",
        status: call?.status ?? "inconnu",
        summary: call?.summary ?? "",
        startedAt: call?.started_at ?? event.created_at,
        durationSeconds: call?.duration_seconds ?? null,
        prospectId: event.prospect_id ?? null,
        transcript: (messages ?? [])
          .filter((message) => message.call_sid === event.call_id)
          .map((message) => ({
            role: message.role as "caller" | "assistant",
            content: message.content,
            createdAt: message.created_at,
          })),
      };
    });

    return { ok: true as const, calls: callsResult };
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


const lineActivationAdminSchema = z.discriminatedUnion("action", [
  z.object({
    businessId: z.string().uuid(),
    action: z.literal("start_provisioning"),
  }),
  z.object({
    businessId: z.string().uuid(),
    action: z.literal("action_required"),
  }),
  z.object({
    businessId: z.string().uuid(),
    action: z.literal("activate"),
    lineNumber: z
      .string()
      .trim()
      .min(10)
      .max(20)
      .refine(
        (value) => /^(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}$/.test(value),
        "Numéro français invalide.",
      ),
  }),
]);

function normalizeFrenchLineNumber(value: string): string {
  const compact = value.trim().replace(/[ .-]/g, "");
  return compact.startsWith("+33") ? compact : `+33${compact.slice(1)}`;
}

/** Actions opérationnelles superadmin sur une demande de ligne. */
export const updateLineActivationRequest = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => lineActivationAdminSchema.parse(input))
  .handler(async ({ data }) => {
    const now = new Date().toISOString();

    const { data: current, error: currentError } = await supabaseAdmin
      .from("telephony_configs")
      .select("business_id,provisioning_status,requested_number_mode,requested_prefix,existing_number")
      .eq("business_id", data.businessId)
      .maybeSingle();

    if (currentError || !current) {
      console.error(
        "[superadmin] demande ligne introuvable",
        currentError?.message ?? data.businessId,
      );
      return { ok: false as const, message: "Demande de ligne introuvable." };
    }

    if (data.action === "start_provisioning") {
      const { error } = await supabaseAdmin
        .from("telephony_configs")
        .update({
          provisioning_status: "provisioning",
          updated_at: now,
        })
        .eq("business_id", data.businessId);

      if (error) {
        console.error("[superadmin] prise en charge ligne", error.message);
        return { ok: false as const, message: "Impossible de prendre en charge la demande." };
      }
      return { ok: true as const, message: "Demande prise en charge." };
    }

    if (data.action === "action_required") {
      const { error } = await supabaseAdmin
        .from("telephony_configs")
        .update({
          provisioning_status: "action_required",
          updated_at: now,
        })
        .eq("business_id", data.businessId);

      if (error) {
        console.error("[superadmin] action requise ligne", error.message);
        return { ok: false as const, message: "Impossible de mettre la demande en attente." };
      }
      return { ok: true as const, message: "Demande marquée comme action requise." };
    }

    const lineNumber = normalizeFrenchLineNumber(data.lineNumber);
    const { error } = await supabaseAdmin
      .from("telephony_configs")
      .update({
        ovh_number: lineNumber,
        provisioning_status: "active",
        updated_at: now,
      })
      .eq("business_id", data.businessId);

    if (error) {
      console.error("[superadmin] activation ligne", error.message);
      return { ok: false as const, message: "Impossible d'activer la ligne." };
    }

    try {
      const { emailTemplates, sendEmail } = await import("@/lib/email.server");
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("id", data.businessId)
        .maybeSingle();
      if (profile?.email) {
        await sendEmail({
          to: profile.email,
          label: "line-activated",
          idempotencyKey: `line-activated-${data.businessId}-${lineNumber}`,
          ...emailTemplates.lineActivated(lineNumber),
        });
      }
    } catch (notifyError) {
      console.error(
        "[superadmin] notification activation ligne",
        notifyError instanceof Error ? notifyError.message : notifyError,
      );
    }

    return {
      ok: true as const,
      message:
        current.requested_number_mode === "keep"
          ? "Ligne AlloClient activée. Le client verra maintenant le numéro de destination du renvoi."
          : "Nouveau numéro AlloClient activé.",
      lineNumber,
    };
  });
