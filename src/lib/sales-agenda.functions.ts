import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const listSalesAgenda = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const base = "id,name,email,phone,activity,preferred_date,call_id,source,prospect_id,status,need,note,created_at,updated_at";
    const withScheduled = await supabaseAdmin
      .from("public_demo_meetings")
      .select(`${base},scheduled_at`)
      .order("created_at", { ascending: false })
      .limit(500);
    if (!withScheduled.error) {
      return { ok: true as const, meetings: withScheduled.data ?? [] };
    }
    const fallback = await supabaseAdmin
      .from("public_demo_meetings")
      .select(base)
      .order("created_at", { ascending: false })
      .limit(500);
    if (fallback.error) return { ok: false as const, message: fallback.error.message, meetings: [] };
    return {
      ok: true as const,
      meetings: (fallback.data ?? []).map((meeting: any) => ({
        ...meeting,
        scheduled_at: meeting.preferred_date || null,
      })),
    };
  });

const statusInput = z.object({ id: z.string().uuid(), status: z.enum(["requested","confirmed","completed","cancelled"]) });
export const updateSalesMeetingStatus = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((data) => statusInput.parse(data))
  .handler(async ({ data }) => {
    const { data: row, error } = await supabaseAdmin.from("public_demo_meetings")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id).select("*").single();
    return error ? { ok: false as const, message: error.message } : { ok: true as const, meeting: row };
  });

export const listVoiceLearning = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { data, error } = await supabaseAdmin.from("voice_learning_events")
      .select("id,call_id,call_purpose,prospect_id,event_type,payload,created_at")
      .order("created_at", { ascending: false }).limit(500);
    if (error) return { ok: false as const, message: error.message, events: [], summary: {} };
    const events = data ?? [];
    const standardEnded = events.filter(
      (event: any) => event.event_type === "call_ended" && (event.call_purpose || "standard") === "standard",
    );
    const outcomes = standardEnded
      .map((event: any) => event.payload?.service_outcome)
      .filter((value: any) => value && typeof value === "object");

    const toolUsed = (name: string) =>
      outcomes.filter((outcome: any) =>
        Array.isArray(outcome.tools) &&
        outcome.tools.some((tool: any) => tool?.name === name && tool?.success === true),
      ).length;

    const summary: Record<string, number> = {
      "Appels Standard": standardEnded.length,
      "Résolus sans escalade": outcomes.filter(
        (outcome: any) =>
          outcome.reason === "fin_normale" &&
          outcome.transferred !== true &&
          outcome.callback_created !== true &&
          outcome.appointment_created !== true &&
          Number(outcome.tool_failures ?? 0) === 0,
      ).length,
      "Transferts humains": outcomes.filter((outcome: any) => outcome.transferred === true).length,
      "Rappels créés": outcomes.filter((outcome: any) => outcome.callback_created === true).length,
      "RDV demandés": outcomes.filter((outcome: any) => outcome.appointment_created === true).length,
      "Appels avec échec outil": outcomes.filter((outcome: any) => Number(outcome.tool_failures ?? 0) > 0).length,
      "Commandes consultées": toolUsed("get_order_status") + toolUsed("find_recent_orders"),
      "Recherches produit": toolUsed("search_catalog"),
      "Vérifications stock": toolUsed("check_stock"),
    };
    return { ok: true as const, events, summary };
  });
