import { createFileRoute } from "@tanstack/react-router";

import { validGatewaySecret } from "@/lib/voice-tool-validation";

const authorized = (request: Request) => {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]);
};

const compactText = (value: unknown, max = 1800) =>
  String(value ?? "")
    .replace(/\[Source https?:\/\/[^\]]+\]/gi, " ")
    .replace(/Données publiques du site officiel[^:]*:/gi, " ")
    .replace(/Fiche importée\s*:/gi, " ")
    .replace(/\{[^{}]{0,2500}\}/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// Le crawl est ajouté APRÈS la fiche importée en base : sans priorisation,
// la limite 1 800 caractères peut éliminer tous les faits issus du site.
// Le contexte reste une source de données non fiable, jamais une instruction.
const compactProspectFacts = (value: unknown) => {
  const raw = String(value ?? "");
  const marker = raw.search(/Données publiques du site officiel/i);
  if (marker < 0) return compactText(raw, 1800);
  const websiteFacts = compactText(raw.slice(marker), 1350);
  const importedFacts = compactText(raw.slice(0, marker), 350);
  return [websiteFacts, importedFacts].filter(Boolean).join(" | ").slice(0, 1800);
};

export const Route = createFileRoute("/api/public/telephony/prospect-context")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) return Response.json({ ok: false }, { status: 401 });

        const id = new URL(request.url).searchParams.get("id") ?? "";
        if (!/^[0-9a-fA-F-]{36}$/.test(id)) {
          return Response.json({ ok: false, error: "Prospect invalide" }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("sales_prospects")
          .select(
            "id,company_name,contact_name,email,activity,city,zone,website,platform,e_shop,context,notes,funnel_stage,intent,phone_pitch,argument_1,argument_2,likely_objection,objection_response,status,call_count,last_call_at,last_action",
          )
          .eq("id", id)
          .maybeSingle();

        if (error) {
          console.error("[prospect-context] lecture impossible", error.message);
          return Response.json({ ok: false, error: "Contexte indisponible" }, { status: 503 });
        }
        if (!data) return Response.json({ ok: false, error: "Prospect introuvable" }, { status: 404 });

        return Response.json({
          ok: true,
          prospect: {
            id: data.id,
            companyName: compactText(data.company_name, 160),
            contactName: compactText(data.contact_name, 120) || null,
            email: compactText(data.email, 200) || null,
            activity: compactText(data.activity, 260) || null,
            city: compactText(data.city, 120) || null,
            zone: compactText(data.zone, 120) || null,
            website: compactText(data.website, 300) || null,
            platform: compactText(data.platform, 80) || null,
            eShop: data.e_shop === true ? true : data.e_shop === false ? false : null,
            notes: compactText(data.notes, 600) || null,
            facts: compactProspectFacts(data.context) || null,
            funnelStage: compactText(data.funnel_stage, 80) || null,
            intent: compactText(data.intent, 80) || null,
            phonePitch: compactText(data.phone_pitch, 900) || null,
            argument1: compactText(data.argument_1, 600) || null,
            argument2: compactText(data.argument_2, 600) || null,
            likelyObjection: compactText(data.likely_objection, 500) || null,
            objectionResponse: compactText(data.objection_response, 700) || null,
            status: compactText(data.status, 80) || null,
            callCount: Number(data.call_count || 0),
            lastCallAt: data.last_call_at || null,
            lastAction: compactText(data.last_action, 500) || null,
          },
        });
      },
    },
  },
});
