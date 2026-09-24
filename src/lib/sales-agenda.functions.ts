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
    const summary = events.reduce<Record<string, number>>((acc, event) => {
      acc[event.event_type] = (acc[event.event_type] ?? 0) + 1;
      return acc;
    }, {});
    return { ok: true as const, events, summary };
  });
