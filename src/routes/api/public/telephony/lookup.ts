import { timingSafeEqual } from "crypto";

import { createFileRoute } from "@tanstack/react-router";

/**
 * Endpoint appelé par la passerelle vocale (Asterisk/Node.js) au décroché d'un
 * appel entrant pour identifier l'entreprise AlloClient à partir du numéro téléphonique
 * composé. La comparaison se fait sur les 9 derniers chiffres afin d'accepter
 * les formats 01XXXXXXXX, +331XXXXXXXX et 00331XXXXXXXX.
 *
 * Authentification : en-tête `Authorization: Bearer <VOICE_GATEWAY_SECRET>`.
 *
 * GET /api/public/telephony/lookup?to=<numéro composé>
 */
function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

function last9(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

export const Route = createFileRoute("/api/public/telephony/lookup")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env["VOICE_GATEWAY_SECRET"];
        if (!secret) {
          return Response.json(
            { ok: false, error: "Passerelle non configurée (secret manquant côté AlloClient)." },
            { status: 503 },
          );
        }
        const token = bearerToken(request);
        const left = Buffer.from(token);
        const right = Buffer.from(secret);
        if (left.length !== right.length || !timingSafeEqual(left, right)) {
          return Response.json({ ok: false, error: "Signature invalide." }, { status: 401 });
        }

        const to = new URL(request.url).searchParams.get("to") ?? "";
        if (!to.trim()) {
          return Response.json({ ok: false, error: "Paramètre « to » manquant." }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("telephony_configs")
          .select("business_id, ovh_number")
          .not("ovh_number", "is", null);
        if (error) {
          console.error("[telephony-lookup] lecture impossible", error.message);
          return Response.json({ ok: false, error: "Lecture impossible." }, { status: 500 });
        }

        const wanted = last9(to);
        const match = (data ?? []).find(
          (row) => row.ovh_number && last9(row.ovh_number) === wanted && wanted.length >= 9,
        );
        if (!match) {
          return Response.json(
            { ok: false, error: "Aucune entreprise AlloClient n'est rattachée à ce numéro téléphonique." },
            { status: 404 },
          );
        }

        return Response.json({ ok: true, businessId: match.business_id });
      },
    },
  },
});
