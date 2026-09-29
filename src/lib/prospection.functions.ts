import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const prospectInput = z.object({
  companyName: z.string().trim().min(1),
  contactName: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  email: z.string().trim().optional().default(""),
  website: z.string().trim().optional().default(""),
  activity: z.string().trim().optional().default(""),
  source: z.string().trim().optional().default("manual"),
  status: z.string().trim().optional().default("new"),
  notes: z.string().trim().optional().default(""),
});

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
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const [prospectsRes, callsRes, campaignsRes] = await Promise.all([
      context.supabase.from("prospection_prospects").select("id,status").eq("workspace_id", workspace.id),
      context.supabase.from("prospection_calls").select("id,status,disposition,duration_seconds,created_at,prospect_id").eq("workspace_id", workspace.id).order("created_at", { ascending: false }).limit(100),
      context.supabase.from("prospection_campaigns").select("id,status").eq("workspace_id", workspace.id),
    ]);
    const prospects = prospectsRes.data ?? [];
    const calls = callsRes.data ?? [];
    const qualified = prospects.filter((p: any) => ["qualified", "meeting", "won"].includes(p.status)).length;
    const connected = calls.filter((c: any) => ["answered", "completed"].includes(c.status)).length;
    return {
      prospects: prospects.length,
      calls: calls.length,
      connected,
      qualified,
      activeCampaigns: (campaignsRes.data ?? []).filter((c: any) => c.status === "active").length,
      conversionRate: prospects.length ? Math.round((qualified / prospects.length) * 1000) / 10 : 0,
      recentCalls: calls.slice(0, 8),
    };
  });

export const listProspectionProspects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("prospection_prospects")
      .select("*")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const addProspectionProspect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => prospectInput.parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data: row, error } = await context.supabase.from("prospection_prospects").insert({
      workspace_id: workspace.id,
      company_name: data.companyName,
      contact_name: data.contactName || null,
      phone: data.phone || null,
      email: data.email || null,
      website: data.website || null,
      activity: data.activity || null,
      source: data.source,
      status: data.status,
      notes: data.notes || null,
    }).select("*").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const importProspectionProspects = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ rows: z.array(prospectInput).min(1).max(2000) }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const rows = data.rows.map((row) => ({
      workspace_id: workspace.id,
      company_name: row.companyName,
      contact_name: row.contactName || null,
      phone: row.phone || null,
      email: row.email || null,
      website: row.website || null,
      activity: row.activity || null,
      source: row.source || "csv",
      status: row.status || "new",
      notes: row.notes || null,
    }));
    const { error } = await context.supabase.from("prospection_prospects").insert(rows);
    if (error) throw new Error(error.message);
    return { ok: true as const, imported: rows.length };
  });

export const updateProspectionProspectStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["new", "queued", "called", "callback", "qualified", "meeting", "won", "lost", "do_not_call"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { error } = await context.supabase.from("prospection_prospects").update({ status: data.status, updated_at: new Date().toISOString() }).eq("id", data.id).eq("workspace_id", workspace.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const listProspectionCampaigns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase.from("prospection_campaigns").select("*").eq("workspace_id", workspace.id).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const saveProspectionCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(2),
    objective: z.string().trim().optional().default(""),
    script: z.string().trim().min(20),
    dailyLimit: z.number().int().min(1).max(1000).default(50),
    status: z.enum(["draft", "active", "paused", "completed"]).default("draft"),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const payload = { workspace_id: workspace.id, name: data.name, objective: data.objective || null, script: data.script, daily_limit: data.dailyLimit, status: data.status, updated_at: new Date().toISOString() };
    const query = data.id
      ? context.supabase.from("prospection_campaigns").update(payload).eq("id", data.id).eq("workspace_id", workspace.id)
      : context.supabase.from("prospection_campaigns").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const listProspectionCalls = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const workspace = await requireWorkspace(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("prospection_calls")
      .select("*, prospection_prospects(company_name,contact_name,phone)")
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const requestProspectionNumber = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
