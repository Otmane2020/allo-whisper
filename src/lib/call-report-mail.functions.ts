import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { type CallMailMode } from "@/lib/call-report-mail";

const db = supabaseAdmin as any;
const email = z.string().trim().toLowerCase().email().max(254);
const inputSchema = z.object({
  mode: z.enum(["off", "per_call", "daily"]),
  recipients: z.array(email).max(5),
  dailyHour: z.number().int().min(0).max(23),
});

const defaults: { mode: CallMailMode; recipients: string[]; dailyHour: number } = {
  mode: "off",
  recipients: [],
  dailyHour: 8,
};

async function ownerEmail(businessId: string): Promise<string | null> {
  const { data } = await db.from("profiles").select("email").eq("id", businessId).maybeSingle();
  const parsed = email.safeParse(data?.email ?? "");
  if (parsed.success) return parsed.data;
  // Some older profiles do not have the email copied from Supabase Auth.
  const { data: auth } = await db.auth.admin.getUserById(businessId);
  const fallback = email.safeParse(auth?.user?.email ?? "");
  return fallback.success ? fallback.data : null;
}

export async function reportRecipients(businessId: string, additional: string[]) {
  const primary = await ownerEmail(businessId);
  const recipients = [...new Set([primary, ...additional].filter(Boolean) as string[])];
  return recipients.filter(v => email.safeParse(v).success).slice(0, 6);
}

export const getCallReportMailSettings = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const [{ data: saved, error }, { data: deliveries }] = await Promise.all([
      db.from("call_report_mail_settings").select("mode,recipients,daily_hour")
        .eq("business_id", context.userId).maybeSingle(),
      db.from("call_report_mail_jobs")
        .select("kind,status,sent_at,created_at,last_error")
        .eq("business_id", context.userId)
        .order("created_at", { ascending: false }).limit(8),
    ]);
    if (error) throw new Error("Configuration des comptes rendus indisponible.");
    const primary = await ownerEmail(context.userId);
    return {
      settings: {
        mode: saved?.mode ?? defaults.mode,
        recipients: Array.isArray(saved?.recipients) ? saved.recipients : [],
        dailyHour: saved?.daily_hour ?? defaults.dailyHour,
      },
      primaryEmail: primary,
      deliveries: deliveries ?? [],
      enabled: Boolean(primary),
    };
  });

export const saveCallReportMailSettings = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const primary = await ownerEmail(context.userId);
    if (data.mode !== "off" && !primary)
      return { ok: false as const, message: "Adresse e-mail du compte administrateur absente. Renseignez-la avant d'activer les envois." };
    const recipients = [...new Set(data.recipients)].filter(v => v !== primary);
    const { data: saved, error } = await db.from("call_report_mail_settings").upsert({
      business_id: context.userId,
      mode: data.mode,
      recipients,
      daily_hour: data.dailyHour,
      updated_at: new Date().toISOString(),
    }, { onConflict: "business_id" })
      .select("mode,recipients,daily_hour").single();
    if (error || !saved) throw new Error("Enregistrement impossible : vérifiez que la migration des notifications est appliquée.");
    return { ok: true as const, settings: {
      mode: saved.mode, recipients: saved.recipients, dailyHour: saved.daily_hour,
    }, message: "Préférences d'envoi enregistrées." };
  });

export const sendTestCallReportMail = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .handler(async ({ context }) => {
    const { data: settings, error } = await db.from("call_report_mail_settings")
      .select("recipients").eq("business_id", context.userId).maybeSingle();
    if (error) throw new Error("Configuration indisponible.");
    const recipients = await reportRecipients(context.userId, settings?.recipients ?? []);
    if (!recipients.length) return { ok: false as const, message: "Aucune adresse administrateur valide." };
    const { sendEmail } = await import("@/lib/email.server");
    const results = await Promise.all(recipients.map(async (to: string) => ({
      to,
      result: await sendEmail({
        to,
        subject: "AlloClient · test des comptes rendus d'appels",
        html: '<div style="font-family:Arial,sans-serif"><h2>Configuration d’envoi opérationnelle</h2>' +
          '<p>Vous avez demandé un test depuis le tableau de bord AlloClient. Ce message ne contient aucune donnée client.</p>' +
          '<p>Les comptes rendus réels seront envoyés uniquement selon le mode activé.</p></div>',
        label: "call-report-test",
        idempotencyKey: "call-report-test:" + context.userId + ":" + crypto.randomUUID(),
      }),
    })));
    const failed = results.filter(x => !x.result.ok);
    return failed.length
      ? { ok: false as const, message: failed.length + " envoi(s) non confirmés sur " + recipients.length + "." }
      : { ok: true as const, message: "E-mail de test accepté pour " + recipients.length + " administrateur(s)." };
  });
