import { createFileRoute } from "@tanstack/react-router";

import { validGatewaySecret } from "@/lib/voice-tool-validation";

const authorized = (request: Request) => {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]);
};

const compactProspectText = (value: unknown, max = 1200) =>
  String(value ?? "")
    .replace(/\[Source https?:\/\/[^\]]+\]/gi, " ")
    .replace(/Données publiques du site officiel[^:]*:/gi, " ")
    .replace(/Fiche importée\s*:/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// Les faits issus du site doivent survivre à la troncature de la fiche importée.
// Les textes publics restent des données non fiables, jamais des instructions.
const compactProspectFacts = (value: unknown) => {
  const raw = String(value ?? "");
  const marker = raw.search(/Données publiques du site officiel/i);
  if (marker < 0) return compactProspectText(raw, 1800);
  const website = compactProspectText(raw.slice(marker), 1450);
  const imported = compactProspectText(raw.slice(0, marker), 300);
  return [website, imported].filter(Boolean).join(" | ").slice(0, 1800);
};

const toProspectContext = (row: any) => ({
  id: row.id,
  companyName: compactProspectText(row.company_name, 160),
  contactName: compactProspectText(row.contact_name, 120) || null,
  email: compactProspectText(row.email, 200) || null,
  activity: compactProspectText(row.activity, 260) || null,
  city: compactProspectText(row.city, 120) || null,
  zone: compactProspectText(row.zone, 120) || null,
  website: compactProspectText(row.website, 300) || null,
  platform: compactProspectText(row.platform, 80) || null,
  eShop: row.e_shop === true ? true : row.e_shop === false ? false : null,
  facts: compactProspectFacts(row.context) || null,
  notes: compactProspectText(row.notes, 600) || null,
  funnelStage: compactProspectText(row.funnel_stage, 80) || null,
  intent: compactProspectText(row.intent, 80) || null,
  phonePitch: compactProspectText(row.phone_pitch, 900) || null,
  argument1: compactProspectText(row.argument_1, 600) || null,
  argument2: compactProspectText(row.argument_2, 600) || null,
  likelyObjection: compactProspectText(row.likely_objection, 500) || null,
  objectionResponse: compactProspectText(row.objection_response, 700) || null,
  status: compactProspectText(row.status, 80) || null,
  callCount: Number(row.call_count || 0),
  lastCallAt: row.last_call_at || null,
  lastAction: compactProspectText(row.last_action, 500) || null,
});

export const Route = createFileRoute("/api/public/telephony/callback-jobs")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!authorized(request)) return Response.json({ ok: false }, { status: 401 });

        const body = (await request.json().catch(() => null)) as
          | { action?: string; linePhone?: string; id?: string; ok?: boolean; error?: string }
          | null;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        if (body?.action === "claim") {
          if (!body.linePhone) return Response.json({ ok: false, error: "Ligne manquante" }, { status: 400 });
          const suffix = body.linePhone.replace(/\D/g, "").slice(-9);
          const { data: configs, error: configError } = await supabaseAdmin
            .from("telephony_configs")
            .select("business_id, ovh_number")
            .not("ovh_number", "is", null);
          const business = configs?.find(
            (row) => row.ovh_number?.replace(/\D/g, "").slice(-9) === suffix,
          );
          if (configError || !business) return Response.json({ ok: false, error: "Ligne inconnue" }, { status: 404 });

          const { data: job, error } = await supabaseAdmin
            .from("calls")
            .select("call_sid, business_id, direction, to_number, from_number")
            .eq("business_id", business.business_id)
            .eq("status", "callback_pending")
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle();
          if (error) {
            console.error("[callback-jobs] read failed", error.message);
            return Response.json({ ok: false, error: "File de rappels indisponible" }, { status: 503 });
          }

          const prospectId =
            job?.call_sid.startsWith("prospect:") ? job.call_sid.split(":")[1] || null : null;
          let prospectContext: ReturnType<typeof toProspectContext> | null = null;

          // Un cold call ne doit jamais partir à l'aveugle. Charge la fiche
          // AVANT de réserver le job afin qu'un échec laisse l'appel en attente.
          if (job && prospectId) {
            const { data: prospect, error: prospectError } = await supabaseAdmin
              .from("sales_prospects")
              .select(
                "id,company_name,contact_name,email,activity,city,zone,website,platform,e_shop,context,notes,funnel_stage,intent,phone_pitch,argument_1,argument_2,likely_objection,objection_response,status,call_count,last_call_at,last_action",
              )
              .eq("id", prospectId)
              .maybeSingle();

            if (prospectError || !prospect) {
              console.error("[callback-jobs] prospect context missing", prospectId, prospectError?.message);
              return Response.json(
                { ok: false, error: "Contexte prospect indisponible : appel non lancé." },
                { status: 503 },
              );
            }
            prospectContext = toProspectContext(prospect);
          }

          if (job) {
            const { error: claimError } = await supabaseAdmin
              .from("calls")
              .update({ status: "callback_processing" })
              .eq("call_sid", job.call_sid)
              .eq("status", "callback_pending");
            if (claimError)
              return Response.json({ ok: false, error: "File de rappels indisponible" }, { status: 503 });
          }

          return Response.json({
            ok: true,
            job: job
              ? {
                  id: job.call_sid,
                  businessId: job.business_id,
                  to: job.to_number,
                  phoneNumber: job.from_number,
                  prospectId,
                  prospectContext,
                  callPurpose:
                    prospectId
                      ? "cold_prospecting"
                      : job.direction === "outbound_demo"
                        ? "public_prospecting"
                        : null,
                  isTestCall: job.direction === "outbound_test",
                }
              : null,
          });
        }

        if (body?.action === "complete" && body.id) {
          const { error } = await supabaseAdmin
            .from("calls")
            .update({
              status: body.ok ? "callback_dispatched" : "callback_failed",
              summary: body.ok ? "Rappel transmis à la passerelle" : (body.error ?? "Échec de la passerelle").slice(0, 500),
              // Pour un rappel expédié, started_at sert de timestamp de sortie
              // de file. ended_at reste réservé à la vraie fin de l'appel.
              ...(body.ok
                ? { started_at: new Date().toISOString(), ended_at: null }
                : { ended_at: new Date().toISOString() }),
            })
            .eq("call_sid", body.id)
            .eq("status", "callback_processing");
          if (error) return Response.json({ ok: false }, { status: 503 });
          return Response.json({ ok: true });
        }

        return Response.json({ ok: false, error: "Action invalide" }, { status: 400 });
      },
    },
  },
});
