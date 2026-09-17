import { timingSafeEqual } from "crypto";

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/**
 * Webhook appelé par la passerelle vocale externe (Asterisk/Node.js sur VPS)
 * qui reçoit les appels de la ligne OVH SIP +33 1 85 09 91 15 et dialogue avec
 * Deepgram Voice Agent. AlloClient enregistre ici les appels, la transcription
 * et les résumés.
 *
 * Authentification : en-tête `Authorization: Bearer <VOICE_GATEWAY_SECRET>`.
 * Le même secret doit être configuré sur le serveur de la passerelle.
 */

const eventSchema = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("call_started"),
    call_id: z.string().min(3).max(128),
    from: z.string().max(32).optional(),
    to: z.string().max(32).optional(),
    direction: z.enum(["inbound", "outbound"]).default("inbound"),
  }),
  z.object({
    event: z.literal("call_ended"),
    call_id: z.string().min(3).max(128),
    duration_seconds: z.number().int().nonnegative().max(86400).optional(),
    summary: z.string().max(2000).optional(),
  }),
  z.object({
    event: z.literal("message"),
    call_id: z.string().min(3).max(128),
    role: z.enum(["caller", "assistant"]),
    content: z.string().min(1).max(4000),
    confidence: z.number().min(0).max(1).optional(),
  }),
]);

function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

function secretsMatch(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export const Route = createFileRoute("/api/public/voice-events")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["VOICE_GATEWAY_SECRET"];
        if (!secret) {
          return Response.json(
            { ok: false, error: "Passerelle non configurée (secret manquant côté AlloClient)." },
            { status: 503 },
          );
        }
        if (!secretsMatch(bearerToken(request), secret)) {
          return Response.json({ ok: false, error: "Signature invalide." }, { status: 401 });
        }

        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          return Response.json({ ok: false, error: "Corps JSON invalide." }, { status: 400 });
        }

        const parsed = eventSchema.safeParse(payload);
        if (!parsed.success) {
          return Response.json(
            { ok: false, error: "Événement invalide.", details: parsed.error.issues.map((i) => i.message) },
            { status: 400 },
          );
        }

        const event = parsed.data;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        try {
          if (event.event === "call_started") {
            const { error } = await supabaseAdmin.from("calls").upsert(
              {
                call_sid: event.call_id,
                from_number: event.from ?? null,
                to_number: event.to ?? null,
                direction: event.direction,
                status: "en_cours",
              },
              { onConflict: "call_sid" },
            );
            if (error) throw error;
          } else if (event.event === "call_ended") {
            const { error } = await supabaseAdmin
              .from("calls")
              .update({
                status: "termine",
                ended_at: new Date().toISOString(),
                duration_seconds: event.duration_seconds ?? null,
                summary: event.summary ?? null,
              })
              .eq("call_sid", event.call_id);
            if (error) throw error;
          } else {
            const { error } = await supabaseAdmin.from("call_messages").insert({
              call_sid: event.call_id,
              role: event.role,
              content: event.content,
              confidence: event.confidence ?? null,
            });
            if (error) throw error;
          }
        } catch (error) {
          console.error("[voice-events] écriture impossible", event.event, event.call_id, error);
          return Response.json({ ok: false, error: "Enregistrement impossible." }, { status: 500 });
        }

        console.log("[voice-events]", event.event, event.call_id);
        return Response.json({ ok: true });
      },
      GET: async () =>
        new Response("Webhook passerelle vocale AlloClient (POST JSON, Authorization: Bearer …).", {
          status: 200,
        }),
    },
  },
});
