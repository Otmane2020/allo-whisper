import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  isDailyDue, isOnParisDay, makeReportMailRow, priorParisDay,
  renderCallMail, renderDailyMail, type CallMailRow,
} from "@/lib/call-report-mail";
import { sendEmail } from "@/lib/email.server";

const db = supabaseAdmin as any;
type Job = {
  id: string;
  business_id: string;
  delivery_key: string;
  kind: "per_call" | "daily";
  call_sid: string | null;
  report_day: string | null;
  attempts: number;
};

type Setting = { mode: "off" | "per_call" | "daily"; recipients: string[]; daily_hour: number };

export async function enqueueCallReportMail(businessId: string, callSid: string) {
  const { data: settings, error: settingsError } = await db.from("call_report_mail_settings")
    .select("mode").eq("business_id", businessId).maybeSingle();
  if (settingsError) throw new Error("Préférences mail indisponibles.");
  if (settings?.mode !== "per_call") return { queued: false };
  const { error } = await db.from("call_report_mail_jobs").upsert({
    business_id: businessId,
    delivery_key: "call:" + callSid,
    kind: "per_call",
    call_sid: callSid,
    status: "pending",
  }, { onConflict: "business_id,delivery_key", ignoreDuplicates: true });
  if (error) throw new Error("Mise en file du compte rendu impossible.");
  return { queued: true };
}

async function recipientsFor(businessId: string, additional: string[]) {
  const { reportRecipients } = await import("@/lib/call-report-mail.functions");
  return reportRecipients(businessId, additional);
}

async function reportForCall(businessId: string, callSid: string): Promise<CallMailRow> {
  const { data: call, error } = await db.from("calls")
    .select("call_sid,from_number,direction,status,summary,started_at,duration_seconds")
    .eq("business_id", businessId).eq("call_sid", callSid).maybeSingle();
  if (error || !call || !call.started_at) throw new Error("Appel terminé introuvable pour ce compte.");
  const [{ data: events }, { data: messages }] = await Promise.all([
    db.from("voice_learning_events").select("payload")
      .eq("business_id", businessId).eq("call_id", callSid)
      .eq("event_type", "call_ended").eq("call_purpose", "standard")
      .order("created_at", { ascending: false }).limit(1),
    db.from("call_messages").select("role,content")
      .eq("call_sid", callSid).eq("role", "caller")
      .order("created_at", { ascending: true }).limit(5),
  ]);
  if (!events?.length) throw new Error("Compte rendu standard non enregistré.");
  return makeReportMailRow(call, events[0]?.payload?.service_outcome ?? null, messages ?? []);
}

async function reportsForDay(businessId: string, day: string): Promise<CallMailRow[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Jour invalide");
  // Include both Paris DST variants; filter exactly by Europe/Paris below.
  const start = new Date(day + "T00:00:00Z");
  const end = new Date(start.getTime() + 2 * 86400000);
  const lower = new Date(start.getTime() - 4 * 3600000);
  const { data: calls, error } = await db.from("calls")
    .select("call_sid,from_number,direction,status,summary,started_at,duration_seconds")
    .eq("business_id", businessId)
    .gte("started_at", lower.toISOString()).lt("started_at", end.toISOString())
    .order("started_at", { ascending: true }).limit(1000);
  if (error) throw new Error("Journal d'appels indisponible.");
  const eligible = (calls ?? []).filter((c: any) => c.started_at && isOnParisDay(c.started_at, day));
  if (!eligible.length) return [];
  const ids = eligible.map((c: any) => c.call_sid);
  const outcomes = new Map<string, any>();
  // Only true standard calls enter customer digests: never send Olivia's sales calls.
  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data: events, error: eventError } = await db.from("voice_learning_events")
      .select("call_id,payload,created_at")
      .eq("business_id", businessId).eq("event_type", "call_ended")
      .eq("call_purpose", "standard")
      .in("call_id", ids.slice(offset, offset + 100))
      .order("created_at", { ascending: false }).limit(300);
    if (eventError) throw new Error("Événements d'appels indisponibles.");
    for (const e of events ?? []) if (!outcomes.has(e.call_id)) outcomes.set(e.call_id, e.payload?.service_outcome ?? null);
  }
  return eligible.filter((c: any) => outcomes.has(c.call_sid))
    .map((c: any) => makeReportMailRow(c, outcomes.get(c.call_sid)));
}

async function enqueueDailyReports(now: Date) {
  let queued = 0;
  // One tick covers a large number of tenants; every job is idempotent.
  for (let offset = 0; offset < 10000; offset += 500) {
    const { data: settings, error } = await db.from("call_report_mail_settings")
      .select("business_id,daily_hour")
      .eq("mode", "daily").order("business_id", { ascending: true })
      .range(offset, offset + 499);
    if (error) throw new Error("Lecture des préférences quotidiennes impossible.");
    if (!settings?.length) break;
    const reportDay = priorParisDay(now);
    const rows = settings.filter((s: any) => isDailyDue(s.daily_hour, now))
      .map((s: any) => ({
        business_id: s.business_id,
        delivery_key: "daily:" + reportDay,
        kind: "daily",
        report_day: reportDay,
        status: "pending",
      }));
    if (rows.length) {
      const { error: enqueueError } = await db.from("call_report_mail_jobs")
        .upsert(rows, { onConflict: "business_id,delivery_key", ignoreDuplicates: true });
      if (enqueueError) throw new Error("Création du récapitulatif quotidien impossible.");
      queued += rows.length;
    }
    if (settings.length < 500) break;
  }
  return queued;
}

async function markJob(job: Job, status: "sent" | "pending" | "failed", errorMessage?: string) {
  const patch: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
    last_error: errorMessage ? errorMessage.slice(0, 180) : null,
  };
  if (status === "sent") patch.sent_at = new Date().toISOString();
  if (status === "pending") patch.next_attempt_at = new Date(Date.now() + Math.min(60, 2 ** job.attempts) * 60000).toISOString();
  const { error } = await db.from("call_report_mail_jobs")
    .update(patch).eq("id", job.id).eq("status", "processing");
  if (error) throw new Error("Suivi du compte rendu non enregistré.");
}

async function deliver(job: Job) {
  const { data: settings, error } = await db.from("call_report_mail_settings")
    .select("mode,recipients,daily_hour").eq("business_id", job.business_id).maybeSingle();
  if (error) throw new Error("Préférences du client indisponibles.");
  if (!settings || (job.kind === "per_call" && settings.mode !== "per_call")
    || (job.kind === "daily" && settings.mode !== "daily")) {
    await markJob(job, "failed", "Mode désactivé ou modifié.");
    return "skipped";
  }
  const recipients = await recipientsFor(job.business_id, settings.recipients ?? []);
  if (!recipients.length) throw new Error("Aucune adresse administrateur valide.");
  let mail: { subject: string; html: string };
  if (job.kind === "per_call") {
    if (!job.call_sid) throw new Error("Référence appel manquante.");
    mail = renderCallMail(await reportForCall(job.business_id, job.call_sid));
  } else {
    if (!job.report_day) throw new Error("Jour du récapitulatif manquant.");
    mail = renderDailyMail(job.report_day, await reportsForDay(job.business_id, job.report_day));
  }

  // Per-recipient idempotency means a partial delivery can be retried safely.
  const results = await Promise.all(recipients.map(async (to: string) => {
    const { createHash } = await import("node:crypto");
    const key = createHash("sha256").update(to).digest("hex").slice(0, 20);
    return sendEmail({
      to,
      subject: mail.subject,
      html: mail.html,
      label: job.kind === "daily" ? "call-report-daily" : "call-report-per-call",
      idempotencyKey: "call-report:" + job.id + ":" + key,
    });
  }));
  if (results.some(r => !r.ok)) throw new Error("Envoi non confirmé pour un ou plusieurs destinataires.");
  await markJob(job, "sent");
  return "sent";
}

export async function runCallReportMailTick(now = new Date()) {
  const enqueued = await enqueueDailyReports(now);
  const { data, error } = await db.rpc("claim_call_report_mail_jobs", { p_limit: 12 });
  if (error) throw new Error("File de notifications absente ou indisponible.");
  const jobs: Job[] = data ?? [];
  let sent = 0, failed = 0, skipped = 0;
  for (const job of jobs) {
    try {
      const outcome = await deliver(job);
      if (outcome === "sent") sent++;
      else skipped++;
    } catch (cause) {
      failed++;
      const message = cause instanceof Error ? cause.message : "Erreur inconnue";
      try {
        await markJob(job, job.attempts >= 5 ? "failed" : "pending", message);
      } catch (writeError) {
        console.error("[call-mail] retry marker unavailable", writeError instanceof Error ? writeError.message : "unknown");
      }
    }
  }
  return { ok: true, enqueued, processed: jobs.length, sent, failed, skipped };
}
