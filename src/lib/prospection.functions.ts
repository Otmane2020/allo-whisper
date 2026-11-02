import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireApprovedProspection } from "@/integrations/supabase/customer-access-middleware";
import type { Json } from "@/integrations/supabase/types";

const PROSPECT_STATUSES = [
  "new",
  "queued",
  "called",
  "callback",
  "qualified",
  "meeting",
  "won",
  "lost",
  "do_not_call",
] as const;

const prospectStatusSchema = z.enum(PROSPECT_STATUSES);

const prospectInput = z.object({
  companyName: z.string().trim().min(1),
  contactName: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  email: z.string().trim().optional().default(""),
  website: z.string().trim().optional().default(""),
  activity: z.string().trim().optional().default(""),
  source: z.string().trim().optional().default("manual"),
  status: prospectStatusSchema.optional().default("new"),
  notes: z.string().trim().optional().default(""),
  tags: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  score: z.number().int().min(0).max(100).optional().default(0),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional().default("normal"),
});

function normalizePhone(value: string | null | undefined) {
  return (value ?? "").replace(/\D/g, "");
}

function normalizeEmail(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

async function workspaceForUser(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("prospection_workspaces")
    .select("*")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function requireWorkspace(supabase: any, userId: string) {
  const workspace = await workspaceForUser(supabase, userId);
  if (!workspace) throw new Error("Configurez d'abord votre espace Prospection.");
  return workspace;
}

async function addEvent(
  supabase: any,
  workspaceId: string,
  payload: {
    prospectId?: string | null;
    campaignId?: string | null;
    callId?: string | null;
    eventType: string;
    title: string;
    detail?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  const { error } = await supabase.from("prospection_events").insert({
    workspace_id: workspaceId,
    prospect_id: payload.prospectId ?? null,
    campaign_id: payload.campaignId ?? null,
    call_id: payload.callId ?? null,
    event_type: payload.eventType,
    title: payload.title,
    detail: payload.detail ?? null,
    metadata: payload.metadata ?? {},
  });
  if (error) console.warn("[prospection] timeline event", error.message);
}

export const getProspectionWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const workspace = await workspaceForUser(context.supabase, context.userId);
    if (!workspace) return { workspace: null, number: null, subscription: null };
    const [{ data: number }, { data: subscription }] = await Promise.all([
      context.supabase.from("prospection_numbers").select("*").eq("workspace_id", workspace.id).maybeSingle(),
      context.supabase.from("prospection_subscriptions").select("*").eq("workspace_id", workspace.id).maybeSingle(),
    ]);
    return { workspace, number: number ?? null, subscription: subscription ?? null };
  });

export const saveProspectionWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      companyName: z.string().trim().min(2),
      website: z.string().trim().optional().default(""),
      industry: z.string().trim().optional().default(""),
      agentName: z.string().trim().min(2).default("Olivia"),
      agentPrompt: z.string().trim().optional().default(""),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: workspace, error } = await context.supabase
      .from("prospection_workspaces")
      .upsert({
        owner_id: context.userId,
        company_name: data.companyName,
        website: data.website || null,
        industry: data.industry || null,
        agent_name: data.agentName,
        agent_prompt: data.agentPrompt || null,
        status: "ready",
        updated_at: new Date().toISOString(),
      }, { onConflict: "owner_id" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true as const, workspace };
  });

export const getProspectionDashboard = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [prospectsRes, callsRes, campaignsRes, tasksRes] = await Promise.all([
      context.supabase.from("prospection_prospects").select("id,status,created_at,next_action_at,phone,archived_at").eq("workspace_id", workspace.id),
      context.supabase.from("prospection_calls").select("id,status,disposition,duration_seconds,created_at,prospect_id,campaign_id").eq("workspace_id", workspace.id).gte("created_at", since30).order("created_at", { ascending: false }).limit(1000),
      context.supabase.from("prospection_campaigns").select("id,name,status,created_at").eq("workspace_id", workspace.id).order("created_at", { ascending: false }),
      context.supabase.from("prospection_tasks").select("id,title,type,due_at,status,prospect_id,prospection_prospects(company_name,contact_name)").eq("workspace_id", workspace.id).neq("status", "completed").order("due_at", { ascending: true }).limit(30),
    ]);

    const prospects = (prospectsRes.data ?? []).filter((p: any) => !p.archived_at);
    const calls = callsRes.data ?? [];
    const campaigns = campaignsRes.data ?? [];
    const tasks = tasksRes.data ?? [];
    const qualified = prospects.filter((p: any) => ["qualified", "meeting", "won"].includes(p.status)).length;
    const meetings = prospects.filter((p: any) => ["meeting", "won"].includes(p.status)).length;
    const won = prospects.filter((p: any) => p.status === "won").length;
    const connected = calls.filter((c: any) => ["answered", "completed", "connected"].includes(c.status) || ["connected", "qualified", "meeting", "refused"].includes(c.disposition)).length;
    const totalSeconds = calls.reduce((sum: number, call: any) => sum + (call.duration_seconds || 0), 0);
    const todayCalls = calls.filter((c: any) => new Date(c.created_at) >= today).length;
    const dueToday = tasks.filter((task: any) => {
      const due = new Date(task.due_at);
      return due >= today && due < tomorrow;
    });
    const overdue = tasks.filter((task: any) => new Date(task.due_at) < today);

    const activityByDay = Array.from({ length: 14 }, (_, index) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (13 - index));
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      return {
        date: d.toISOString().slice(0, 10),
        calls: calls.filter((c: any) => {
          const created = new Date(c.created_at);
          return created >= d && created < next;
        }).length,
      };
    });

    const campaignStats = campaigns.slice(0, 5).map((campaign: any) => {
      const campaignCalls = calls.filter((call: any) => call.campaign_id === campaign.id);
      const campaignConnected = campaignCalls.filter((call: any) => ["answered", "completed", "connected"].includes(call.status) || ["connected", "qualified", "meeting"].includes(call.disposition)).length;
      const campaignQualified = campaignCalls.filter((call: any) => ["qualified", "meeting"].includes(call.disposition)).length;
      return {
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        calls: campaignCalls.length,
        connected: campaignConnected,
        qualified: campaignQualified,
      };
    });

    return {
      prospects: prospects.length,
      calls: calls.length,
      callsToday: todayCalls,
      connected,
      qualified,
      meetings,
      won,
      activeCampaigns: campaigns.filter((c: any) => c.status === "active").length,
      conversionRate: prospects.length ? Math.round((qualified / prospects.length) * 1000) / 10 : 0,
      contactRate: calls.length ? Math.round((connected / calls.length) * 1000) / 10 : 0,
      avgDurationSeconds: calls.length ? Math.round(totalSeconds / calls.length) : 0,
      dueToday,
      overdue,
      activityByDay,
      campaignStats,
      funnel: {
        new: prospects.filter((p: any) => p.status === "new").length,
        contacted: prospects.filter((p: any) => ["called", "callback", "qualified", "meeting", "won"].includes(p.status)).length,
        qualified,
        meeting: meetings,
        won,
      },
      dataQuality: {
        withoutPhone: prospects.filter((p: any) => !p.phone).length,
        withoutNextAction: prospects.filter((p: any) => !["won", "lost", "do_not_call"].includes(p.status) && !p.next_action_at).length,
      },
      recentCalls: calls.slice(0, 8),
    };
  });

export const listProspectionProspects = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("prospection_prospects")
      .select("*")
      .eq("workspace_id", workspace.id)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getProspectionProspectDetail = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const [prospectRes, eventsRes, tasksRes, callsRes] = await Promise.all([
      context.supabase.from("prospection_prospects").select("*").eq("id", data.id).eq("workspace_id", workspace.id).single(),
      context.supabase.from("prospection_events").select("*").eq("workspace_id", workspace.id).eq("prospect_id", data.id).order("created_at", { ascending: false }).limit(100),
      context.supabase.from("prospection_tasks").select("*").eq("workspace_id", workspace.id).eq("prospect_id", data.id).order("due_at", { ascending: true }).limit(100),
      context.supabase.from("prospection_calls").select("*").eq("workspace_id", workspace.id).eq("prospect_id", data.id).order("created_at", { ascending: false }).limit(50),
    ]);
    if (prospectRes.error) throw new Error(prospectRes.error.message);
    return {
      prospect: prospectRes.data,
      events: eventsRes.data ?? [],
      tasks: tasksRes.data ?? [],
      calls: callsRes.data ?? [],
    };
  });

export const addProspectionProspect = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => prospectInput.parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const phone = normalizePhone(data.phone);
    const email = normalizeEmail(data.email);
    if (phone || email) {
      const { data: existing } = await context.supabase
        .from("prospection_prospects")
        .select("id,company_name")
        .eq("workspace_id", workspace.id)
        .or([phone ? `phone.eq.${phone}` : "", email ? `email.ilike.${email}` : ""].filter(Boolean).join(","))
        .limit(1);
      if (existing?.length)
        throw new Error(`Ce prospect existe déjà : ${existing[0]?.company_name ?? "inconnu"}.`);
    }

    const { data: row, error } = await context.supabase.from("prospection_prospects").insert({
      workspace_id: workspace.id,
      company_name: data.companyName,
      contact_name: data.contactName || null,
      phone: phone || null,
      email: email || null,
      website: data.website || null,
      activity: data.activity || null,
      source: data.source,
      status: data.status,
      notes: data.notes || null,
      tags: data.tags,
      score: data.score,
      priority: data.priority,
    }).select("*").single();
    if (error) throw new Error(error.message);
    await addEvent(context.supabase, workspace.id, {
      prospectId: row.id,
      eventType: "prospect_created",
      title: "Prospect créé",
      detail: `Ajouté depuis ${data.source || "manuel"}`,
    });
    return row;
  });

export const updateProspectionProspect = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid(),
    companyName: z.string().trim().min(1),
    contactName: z.string().trim().optional().default(""),
    phone: z.string().trim().optional().default(""),
    email: z.string().trim().optional().default(""),
    website: z.string().trim().optional().default(""),
    activity: z.string().trim().optional().default(""),
    status: prospectStatusSchema,
    tags: z.array(z.string().trim().min(1)).max(20).default([]),
    score: z.number().int().min(0).max(100).default(0),
    priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
    notes: z.string().trim().optional().default(""),
    nextActionAt: z.string().datetime().nullable().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { error } = await context.supabase.from("prospection_prospects").update({
      company_name: data.companyName,
      contact_name: data.contactName || null,
      phone: normalizePhone(data.phone) || null,
      email: normalizeEmail(data.email) || null,
      website: data.website || null,
      activity: data.activity || null,
      status: data.status,
      tags: data.tags,
      score: data.score,
      priority: data.priority,
      notes: data.notes || null,
      next_action_at: data.nextActionAt ?? null,
      opted_out_at: data.status === "do_not_call" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", data.id).eq("workspace_id", workspace.id);
    if (error) throw new Error(error.message);
    await addEvent(context.supabase, workspace.id, {
      prospectId: data.id,
      eventType: "prospect_updated",
      title: "Fiche prospect mise à jour",
      metadata: { status: data.status, score: data.score, priority: data.priority },
    });
    return { ok: true as const };
  });

export const importProspectionProspects = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({
    rows: z.array(prospectInput).min(1).max(2000),
    fileName: z.string().trim().max(255).optional().default("import.csv"),
    duplicateMode: z.enum(["skip", "update"]).optional().default("skip"),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data: existingRows, error: existingError } = await context.supabase
      .from("prospection_prospects")
      .select("id,phone,email")
      .eq("workspace_id", workspace.id)
      .limit(5000);
    if (existingError) throw new Error(existingError.message);

    const byPhone = new Map<string, string>();
    const byEmail = new Map<string, string>();
    for (const row of existingRows ?? []) {
      const phone = normalizePhone(row.phone);
      const email = normalizeEmail(row.email);
      if (phone) byPhone.set(phone, row.id);
      if (email) byEmail.set(email, row.id);
    }

    const inserts: any[] = [];
    const updates: Array<{ id: string; payload: any }> = [];
    let duplicates = 0;
    let invalid = 0;

    for (const row of data.rows) {
      const phone = normalizePhone(row.phone);
      const email = normalizeEmail(row.email);
      if (!row.companyName.trim() || (!phone && !email)) {
        invalid += 1;
        continue;
      }
      const existingId = (phone && byPhone.get(phone)) || (email && byEmail.get(email));
      const payload = {
        workspace_id: workspace.id,
        company_name: row.companyName,
        contact_name: row.contactName || null,
        phone: phone || null,
        email: email || null,
        website: row.website || null,
        activity: row.activity || null,
        source: row.source || "csv",
        status: row.status || "new",
        notes: row.notes || null,
        tags: row.tags ?? [],
        score: row.score ?? 0,
        priority: row.priority ?? "normal",
        updated_at: new Date().toISOString(),
      };
      if (existingId) {
        duplicates += 1;
        if (data.duplicateMode === "update") updates.push({ id: existingId, payload });
        continue;
      }
      inserts.push(payload);
      const tempKey = `new:${inserts.length}`;
      if (phone) byPhone.set(phone, tempKey);
      if (email) byEmail.set(email, tempKey);
    }

    if (inserts.length) {
      const { error } = await context.supabase.from("prospection_prospects").insert(inserts);
      if (error) throw new Error(error.message);
    }
    for (const item of updates) {
      const { error } = await context.supabase.from("prospection_prospects").update(item.payload).eq("id", item.id).eq("workspace_id", workspace.id);
      if (error) throw new Error(error.message);
    }

    await context.supabase.from("prospection_import_jobs").insert({
      workspace_id: workspace.id,
      file_name: data.fileName,
      total_rows: data.rows.length,
      imported_rows: inserts.length,
      updated_rows: updates.length,
      duplicate_rows: duplicates,
      invalid_rows: invalid,
      duplicate_mode: data.duplicateMode,
      status: "completed",
    });

    return {
      ok: true as const,
      imported: inserts.length,
      updated: updates.length,
      duplicates,
      invalid,
    };
  });

export const listProspectionImports = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("prospection_import_jobs")
      .select("*")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const updateProspectionProspectStatus = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: prospectStatusSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { error } = await context.supabase.from("prospection_prospects").update({
      status: data.status,
      opted_out_at: data.status === "do_not_call" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", data.id).eq("workspace_id", workspace.id);
    if (error) throw new Error(error.message);
    await addEvent(context.supabase, workspace.id, {
      prospectId: data.id,
      eventType: "status_changed",
      title: "Statut mis à jour",
      detail: data.status,
    });
    return { ok: true as const };
  });

export const bulkUpdateProspectionProspects = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({
    ids: z.array(z.string().uuid()).min(1).max(500),
    action: z.discriminatedUnion("type", [
      z.object({ type: z.literal("status"), status: prospectStatusSchema }),
      z.object({ type: z.literal("tag"), tag: z.string().trim().min(1).max(40) }),
      z.object({ type: z.literal("archive") }),
    ]),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    if (data.action.type === "status") {
      const { error } = await context.supabase.from("prospection_prospects").update({
        status: data.action.status,
        opted_out_at: data.action.status === "do_not_call" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      }).eq("workspace_id", workspace.id).in("id", data.ids);
      if (error) throw new Error(error.message);
    } else if (data.action.type === "archive") {
      const { error } = await context.supabase.from("prospection_prospects").update({
        archived_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("workspace_id", workspace.id).in("id", data.ids);
      if (error) throw new Error(error.message);
    } else {
      const { data: rows, error } = await context.supabase.from("prospection_prospects").select("id,tags").eq("workspace_id", workspace.id).in("id", data.ids);
      if (error) throw new Error(error.message);
      for (const row of rows ?? []) {
        const tags = Array.from(new Set([...(row.tags ?? []), data.action.tag]));
        await context.supabase.from("prospection_prospects").update({ tags, updated_at: new Date().toISOString() }).eq("id", row.id).eq("workspace_id", workspace.id);
      }
    }
    return { ok: true as const, updated: data.ids.length };
  });

export const addProspectionNote = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({ prospectId: z.string().uuid(), note: z.string().trim().min(1).max(5000) }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    await addEvent(context.supabase, workspace.id, {
      prospectId: data.prospectId,
      eventType: "note",
      title: "Note ajoutée",
      detail: data.note,
    });
    return { ok: true as const };
  });

export const listProspectionTasks = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("prospection_tasks")
      .select("*, prospection_prospects(company_name,contact_name,phone)")
      .eq("workspace_id", workspace.id)
      .order("due_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const saveProspectionTask = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid().optional(),
    prospectId: z.string().uuid().nullable().optional(),
    callId: z.string().uuid().nullable().optional(),
    type: z.enum(["call", "email", "meeting", "other"]).default("call"),
    title: z.string().trim().min(2).max(160),
    note: z.string().trim().max(3000).optional().default(""),
    dueAt: z.string().datetime(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const payload = {
      workspace_id: workspace.id,
      prospect_id: data.prospectId ?? null,
      call_id: data.callId ?? null,
      type: data.type,
      title: data.title,
      note: data.note || null,
      due_at: data.dueAt,
      status: "open",
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await context.supabase.from("prospection_tasks").update(payload).eq("id", data.id).eq("workspace_id", workspace.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("prospection_tasks").insert(payload);
      if (error) throw new Error(error.message);
    }
    if (data.prospectId) {
      await context.supabase.from("prospection_prospects").update({ next_action_at: data.dueAt, updated_at: new Date().toISOString() }).eq("id", data.prospectId).eq("workspace_id", workspace.id);
      await addEvent(context.supabase, workspace.id, {
        prospectId: data.prospectId,
        callId: data.callId ?? null,
        eventType: "task_created",
        title: data.title,
        detail: data.note || null,
        metadata: { dueAt: data.dueAt, type: data.type },
      });
    }
    return { ok: true as const };
  });

export const completeProspectionTask = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), completed: z.boolean().default(true) }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { error } = await context.supabase.from("prospection_tasks").update({
      status: data.completed ? "completed" : "open",
      completed_at: data.completed ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", data.id).eq("workspace_id", workspace.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const listProspectionCampaigns = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase.from("prospection_campaigns").select("*").eq("workspace_id", workspace.id).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const saveProspectionCampaign = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(2),
    objective: z.string().trim().optional().default(""),
    script: z.string().trim().min(20),
    dailyLimit: z.number().int().min(1).max(1000).default(50),
    status: z.enum(["draft", "scheduled", "active", "paused", "completed"]).default("draft"),
    timezone: z.string().trim().default("Europe/Paris"),
    weekdays: z.array(z.number().int().min(1).max(7)).min(1).default([1, 2, 3, 4, 5]),
    startTime: z.string().regex(/^\d{2}:\d{2}$/).default("09:00"),
    endTime: z.string().regex(/^\d{2}:\d{2}$/).default("18:00"),
    retryLimit: z.number().int().min(0).max(10).default(2),
    retryDelayMinutes: z.number().int().min(15).max(10080).default(1440),
    voicemailAction: z.enum(["retry", "skip", "complete"]).default("retry"),
    audienceFilter: z.record(z.unknown()).default({}),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const payload = {
      workspace_id: workspace.id,
      name: data.name,
      objective: data.objective || null,
      script: data.script,
      daily_limit: data.dailyLimit,
      status: data.status,
      timezone: data.timezone,
      calling_hours: { weekdays: data.weekdays, start: data.startTime, end: data.endTime },
      retry_limit: data.retryLimit,
      retry_delay_minutes: data.retryDelayMinutes,
      voicemail_action: data.voicemailAction,
      audience_filter: data.audienceFilter as Json,
      updated_at: new Date().toISOString(),
    };
    const query = data.id
      ? context.supabase.from("prospection_campaigns").update(payload).eq("id", data.id).eq("workspace_id", workspace.id)
      : context.supabase.from("prospection_campaigns").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const updateProspectionCampaignStatus = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["draft", "scheduled", "active", "paused", "completed"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const updates: {
      status: string;
      updated_at: string;
      started_at?: string;
      completed_at?: string;
    } = { status: data.status, updated_at: new Date().toISOString() };
    if (data.status === "active") updates.started_at = new Date().toISOString();
    if (data.status === "completed") updates.completed_at = new Date().toISOString();
    const { error } = await context.supabase.from("prospection_campaigns").update(updates).eq("id", data.id).eq("workspace_id", workspace.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setProspectionCampaignAudience = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({ campaignId: z.string().uuid(), prospectIds: z.array(z.string().uuid()).min(1).max(2000) }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data: allowed, error } = await context.supabase.from("prospection_prospects").select("id,status,opted_out_at").eq("workspace_id", workspace.id).in("id", data.prospectIds);
    if (error) throw new Error(error.message);
    const eligible = (allowed ?? []).filter((row: any) => row.status !== "do_not_call" && !row.opted_out_at);
    await context.supabase.from("prospection_campaign_members").delete().eq("workspace_id", workspace.id).eq("campaign_id", data.campaignId);
    if (eligible.length) {
      const { error: insertError } = await context.supabase.from("prospection_campaign_members").insert(eligible.map((row: any) => ({
        workspace_id: workspace.id,
        campaign_id: data.campaignId,
        prospect_id: row.id,
        status: "queued",
      })));
      if (insertError) throw new Error(insertError.message);
    }
    return { ok: true as const, added: eligible.length, excluded: data.prospectIds.length - eligible.length };
  });

export const listProspectionCalls = createServerFn({ method: "GET" })
  .middleware([requireApprovedProspection])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("prospection_calls")
      .select("*, prospection_prospects(company_name,contact_name,phone), prospection_campaigns(name)")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const requestProspectionNumber = createServerFn({ method: "POST" })
  .middleware([requireApprovedProspection])
  .inputValidator((input: unknown) => z.object({
    mode: z.enum(["new_number", "existing_number"]),
    prefix: z.enum(["01", "02", "03", "04", "05", "09"]).default("01"),
    currentNumber: z.string().trim().optional().default(""),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { error } = await context.supabase.from("prospection_numbers").upsert({
      workspace_id: workspace.id,
      mode: data.mode,
      requested_prefix: data.prefix,
      public_number: data.mode === "existing_number" ? data.currentNumber || null : null,
      ovh_forward_number: data.mode === "existing_number" ? data.currentNumber || null : null,
      status: "requested",
      updated_at: new Date().toISOString(),
    }, { onConflict: "workspace_id" });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
