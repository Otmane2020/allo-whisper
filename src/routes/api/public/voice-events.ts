import { timingSafeEqual } from "crypto";

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/**
 * Webhook appelé par la passerelle vocale externe (Asterisk/Node.js sur VPS)
 * qui reçoit les appels de la ligne téléphonique configurée et dialogue avec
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
    business_id: z.string().uuid().optional(),
    from: z.string().max(32).optional(),
    to: z.string().max(32).optional(),
    direction: z.enum(["inbound", "outbound"]).default("inbound"),
    call_purpose: z.string().max(60).optional(),
    prospect_id: z.string().uuid().optional(),
    callback_job_id: z.string().min(3).max(128).optional(),
  }),
  z.object({
    event: z.literal("call_status"),
    call_id: z.string().min(3).max(128),
    business_id: z.string().uuid().optional(),
    call_purpose: z.string().max(60).optional(),
    prospect_id: z.string().uuid().optional(),
    status: z.enum([
      "sonnerie",
      "repondu",
      "messagerie",
      "telephone_eteint",
      "injoignable",
      "occupe",
      "refuse",
      "sans_reponse",
      "transfere",
      "echec",
    ]),
    summary: z.string().max(1000).optional(),
    cause: z.string().max(300).optional(),
  }),
  z.object({
    event: z.literal("call_ended"),
    call_id: z.string().min(3).max(128),
    business_id: z.string().uuid().optional(),
    duration_seconds: z.number().int().nonnegative().max(86400).optional(),
    summary: z.string().max(2000).optional(),
    call_purpose: z.string().max(60).optional(),
    prospect_id: z.string().uuid().optional(),
    callback_job_id: z.string().min(3).max(128).optional(),
    service_outcome: z
      .object({
        reason: z.string().max(120),
        request: z.string().max(500).nullable().optional(),
        tools: z
          .array(z.object({ name: z.string().max(100), success: z.boolean() }))
          .max(20)
          .default([]),
        transferred: z.boolean().default(false),
        callback_created: z.boolean().default(false),
        appointment_created: z.boolean().default(false),
        tool_failures: z.number().int().min(0).max(100).default(0),
        response_avg_ms: z.number().int().nonnegative().nullable().optional(),
        interruptions: z.number().int().nonnegative().max(1000).default(0),
        answering_machine: z.boolean().default(false),
        voicemail_message_left: z.boolean().default(false),
      })
      .optional(),
  }),
  z.object({
    event: z.literal("message"),
    call_id: z.string().min(3).max(128),
    business_id: z.string().uuid().optional(),
    role: z.enum(["caller", "assistant"]),
    content: z.string().min(1).max(4000),
    confidence: z.number().min(0).max(1).optional(),
  }),
  z.object({
    event: z.literal("voicemail"),
    call_id: z.string().min(3).max(128),
    business_id: z.string().uuid(),
    caller_number: z.string().max(32).optional(),
    duration_seconds: z.number().int().min(1).max(180),
    audio_base64: z.string().min(40).max(5_000_000),
  }),
  z.object({
    event: z.literal("gateway_status"),
    business_id: z.string().uuid(),
    asterisk_ok: z.boolean(),
    ovh_registered: z.boolean(),
    deepgram_ok: z.boolean(),
    last_call_id: z.string().max(128).optional(),
    last_call_at: z.string().datetime({ offset: true }).optional(),
    diagnostics: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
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
          if (event.event === "gateway_status") {
            const { error } = await supabaseAdmin.from("gateway_status").upsert(
              {
                business_id: event.business_id,
                asterisk_ok: event.asterisk_ok,
                ovh_registered: event.ovh_registered,
                deepgram_ok: event.deepgram_ok,
                last_call_id: event.last_call_id ?? null,
                last_call_at: event.last_call_at ?? null,
                diagnostics: event.diagnostics ?? {},
                updated_at: new Date().toISOString(),
              },
              { onConflict: "business_id" },
            );
            if (error) throw error;
          } else if (event.event === "call_status") {
            const terminalStatuses = new Set([
              "messagerie",
              "telephone_eteint",
              "injoignable",
              "occupe",
              "refuse",
              "sans_reponse",
              "transfere",
              "echec",
            ]);
            const patch: {
              status: string;
              summary: string | null;
              ended_at?: string;
              duration_seconds?: number;
            } = {
              status: event.status,
              summary: event.summary ?? null,
            };
            if (terminalStatuses.has(event.status)) {
              patch.ended_at = new Date().toISOString();
              patch.duration_seconds = 0;
            }
            const { error } = await supabaseAdmin
              .from("calls")
              .update(patch)
              .eq("call_sid", event.call_id);
            if (error) throw error;

            if (event.call_purpose === "cold_prospecting" && event.prospect_id) {
              const now = new Date().toISOString();
              const actionByStatus: Record<string, string> = {
                sonnerie: "Appel en cours de sonnerie",
                repondu: "Appel répondu",
                messagerie: "Messagerie détectée",
                telephone_eteint: "Téléphone éteint ou abonné absent",
                injoignable: "Téléphone injoignable",
                occupe: "Ligne occupée",
                refuse: "Appel refusé",
                sans_reponse: "Aucune réponse",
                transfere: "Appel transféré",
                echec: "Échec opérateur",
              };
              await supabaseAdmin
                .from("sales_prospects")
                .update({
                  status: terminalStatuses.has(event.status) ? "called" : "calling",
                  last_call_at: now,
                  last_action: actionByStatus[event.status] ?? event.summary ?? event.status,
                  updated_at: now,
                })
                .eq("id", event.prospect_id);

              if (terminalStatuses.has(event.status) && event.status !== "messagerie") {
                await supabaseAdmin.from("prospect_events").insert({
                  prospect_id: event.prospect_id,
                  event_type: "appel_non_decroche",
                  note: [event.summary, event.cause].filter(Boolean).join(" · ").slice(0, 1000),
                });
              }
            }
          } else if (event.event === "call_started") {
            const { error } = await supabaseAdmin.from("calls").upsert(
              {
                call_sid: event.call_id,
                business_id: event.business_id ?? null,
                from_number: event.from ?? null,
                to_number: event.to ?? null,
                direction: event.direction,
                status: "en_cours",
              },
              { onConflict: "call_sid" },
            );
            if (error) throw error;
            if (event.callback_job_id) {
              const { error: callbackError } = await supabaseAdmin
                .from("calls")
                .update({
                  status: "en_cours",
                  summary: "Appel de démonstration en cours",
                })
                .eq("call_sid", event.callback_job_id)
                .in("status", [
                  "callback_processing",
                  "callback_dispatched",
                  "callback_pending",
                  "sonnerie",
                ]);
              if (callbackError) throw callbackError;
            }
            await supabaseAdmin.from("voice_learning_events").insert({ business_id: event.business_id ?? null, call_id: event.call_id, call_purpose: event.call_purpose ?? null, prospect_id: event.prospect_id ?? null, event_type: "call_started", payload: { direction: event.direction, callback_job_id: event.callback_job_id ?? null } });
          } else if (event.event === "call_ended") {
            const finalStatus = event.service_outcome?.answering_machine
              ? "messagerie"
              : event.service_outcome?.transferred
                ? "transfere"
                : ["cold_prospecting", "public_prospecting"].includes(event.call_purpose ?? "")
                  ? "repondu"
                  : "termine";
            const { error } = await supabaseAdmin
              .from("calls")
              .update({
                status: finalStatus,
                ended_at: new Date().toISOString(),
                duration_seconds: event.duration_seconds ?? null,
                summary: event.summary ?? null,
              })
              .eq("call_sid", event.call_id);
            if (error) throw error;

            const { data: completedCall } = await supabaseAdmin
              .from("calls")
              .select("business_id,direction,to_number")
              .eq("call_sid", event.call_id)
              .maybeSingle();

            if (
              completedCall?.business_id &&
              ["outbound", "outbound_operator", "outbound_prospecting"].includes(
                completedCall.direction ?? "",
              )
            ) {
              try {
                const { isFrenchMobileNumber } = await import("@/lib/usage.server");
                if (isFrenchMobileNumber(completedCall.to_number)) {
                  const { maybeAutoRechargeMobileMinutes } = await import("@/lib/stripe.server");
                  const recharge = await maybeAutoRechargeMobileMinutes(
                    completedCall.business_id,
                  );
                  if (recharge.charged) {
                    console.log(
                      "[voice-events] recharge mobile automatique",
                      completedCall.business_id,
                      recharge.minutes,
                    );
                  }
                }
              } catch (rechargeError) {
                // La journalisation de l'appel doit rester valide même si Stripe
                // refuse une recharge hors session.
                console.warn(
                  "[voice-events] recharge automatique indisponible",
                  rechargeError instanceof Error ? rechargeError.message : rechargeError,
                );
              }
            }

            if (event.callback_job_id) {
              const { error: callbackError } = await supabaseAdmin
                .from("calls")
                .update({
                  status: finalStatus,
                  ended_at: new Date().toISOString(),
                  duration_seconds: event.duration_seconds ?? null,
                  summary: event.summary ?? "Appel terminé",
                })
                .eq("call_sid", event.callback_job_id);
              if (callbackError) throw callbackError;
            }
            if (event.call_purpose === "cold_prospecting" && event.prospect_id) {
              const now = new Date().toISOString();
              if (event.service_outcome?.answering_machine) {
                const left = Boolean(event.service_outcome.voicemail_message_left);
                await supabaseAdmin
                  .from("sales_prospects")
                  .update({
                    status: "called",
                    last_call_at: now,
                    last_action: left
                      ? "Messagerie détectée · message laissé par Olivia"
                      : "Messagerie détectée · message non confirmé",
                    updated_at: now,
                  })
                  .eq("id", event.prospect_id);

                await supabaseAdmin.from("prospect_events").insert({
                  prospect_id: event.prospect_id,
                  event_type: "appel_non_decroche",
                  note: left
                    ? "Messagerie détectée automatiquement ; Olivia a laissé le message de prospection."
                    : "Messagerie détectée automatiquement ; message non confirmé.",
                });
              } else {
                const { data: currentProspect } = await supabaseAdmin
                  .from("sales_prospects")
                  .select("status")
                  .eq("id", event.prospect_id)
                  .maybeSingle();
                const status = String(currentProspect?.status ?? "");
                const lastAction =
                  status === "demo_planifiee"
                    ? "Prospect joint · démonstration planifiée"
                    : status === "pas_interesse" || status === "do_not_call"
                      ? "Prospect joint · pas intéressé"
                      : status === "plus_tard" || event.service_outcome?.callback_created
                        ? "Prospect joint · rappel demandé"
                        : "Prospect joint · conversation avec Olivia";
                await supabaseAdmin
                  .from("sales_prospects")
                  .update({
                    last_call_at: now,
                    last_action: lastAction,
                    updated_at: now,
                  })
                  .eq("id", event.prospect_id);
              }
            }

            // When Olivia verbally promises a demo without a matching booking,
            // escalate to a human instead of silently treating the call as successful.
            // Do not create a meeting here: the transcript can mishear emails/dates.
            if (
              ["cold_prospecting", "public_prospecting"].includes(event.call_purpose ?? "") &&
              event.prospect_id &&
              !event.service_outcome?.answering_machine
            ) {
              try {
                const { data: assistantMessages, error: transcriptError } = await supabaseAdmin
                  .from("call_messages")
                  .select("content")
                  .eq("call_sid", event.call_id)
                  .eq("role", "assistant")
                  .order("created_at", { ascending: false })
                  .limit(50);

                if (!transcriptError) {
                  const confirmedSpeech = (assistantMessages ?? []).some((message) =>
                    /(?:d[eé]mo(?:nstration)?|rendez[\s-]?vous).{0,85}(?:confirm[eé]e?|r[eé]serv[eé]e?)/i
                      .test(String(message.content ?? "")),
                  );

                  if (confirmedSpeech) {
                    const { data: actualBookings, error: bookingCheckError } = await supabaseAdmin
                      .from("public_demo_meetings")
                      .select("id")
                      .eq("call_id", event.call_id)
                      .eq("status", "confirmed")
                      .limit(1);
                    if (!bookingCheckError && !actualBookings?.length) {
                      const followUp = "ACTION HUMAINE : Olivia a annoncé une démo confirmée, mais aucune réservation n'a été créée. Vérifier le créneau et l'e-mail avant de recontacter le prospect.";
                      await supabaseAdmin.from("sales_prospects")
                        .update({ last_action: followUp, updated_at: new Date().toISOString() })
                        .eq("id", event.prospect_id);
                      await supabaseAdmin.from("voice_learning_events").insert({
                        business_id: event.business_id ?? null,
                        call_id: event.call_id,
                        call_purpose: event.call_purpose ?? null,
                        prospect_id: event.prospect_id,
                        event_type: "demo_booking_mismatch",
                        payload: {
                          booked: false,
                          claimed_confirmed: true,
                          action: "manual_follow_up_required",
                        },
                      });
                      console.error("[voice-events] Olivia confirmed a demo without a booking", event.call_id);
                    }
                  }
                }
              } catch (auditError) {
                // Never lose the original call_ended event if its audit fails.
                console.error("[voice-events] demo mismatch audit failed",
                  auditError instanceof Error ? auditError.message : "unknown");
              }
            }

            const { error: reportEventError } = await supabaseAdmin.from("voice_learning_events").insert({
              business_id: event.business_id ?? null,
              call_id: event.call_id,
              call_purpose: event.call_purpose ?? null,
              prospect_id: event.prospect_id ?? null,
              event_type: "call_ended",
              payload: {
                duration_seconds: event.duration_seconds ?? null,
                summary: event.summary ?? null,
                callback_job_id: event.callback_job_id ?? null,
                service_outcome: event.service_outcome ?? null,
              },
            });

            if (reportEventError) throw reportEventError;
            // Only the customer's own Standard calls may be mailed to their admins.
            // Prospection Olivia and other businesses are strictly excluded.
            if (event.call_purpose === "standard" && completedCall?.business_id) {
              try {
                const { enqueueCallReportMail } = await import("@/lib/call-report-mail.server");
                await enqueueCallReportMail(completedCall.business_id, event.call_id);
              } catch (mailError) {
                // An e-mail failure must never lose the confirmed call-end event.
                console.warn("[voice-events] compte rendu e-mail en attente",
                  mailError instanceof Error ? mailError.message : "indisponible");
              }
            }
          } else if (event.event === "message") {
            const { error } = await supabaseAdmin.from("call_messages").insert({
              call_sid: event.call_id,
              role: event.role,
              content: event.content,
              confidence: event.confidence ?? null,
            });
            if (error) throw error;
          } else {
            const audio = Buffer.from(event.audio_base64, "base64");
            if (audio.length < 44 || audio.length > 3_000_000 || audio.subarray(0, 4).toString() !== "RIFF") {
              return Response.json({ ok: false, error: "Enregistrement vocal invalide." }, { status: 400 });
            }
            const safeCallId = event.call_id.replace(/[^a-zA-Z0-9._-]/g, "-");
            const recordingPath = `${event.business_id}/${safeCallId}.wav`;
            const { error: uploadError } = await supabaseAdmin.storage
              .from("voicemail-recordings")
              .upload(recordingPath, audio, { contentType: "audio/wav", upsert: true });
            if (uploadError) throw uploadError;
            const { error } = await supabaseAdmin.from("voicemail_messages").upsert(
              {
                business_id: event.business_id,
                call_sid: event.call_id,
                caller_number: event.caller_number ?? null,
                recording_path: recordingPath,
                duration_seconds: event.duration_seconds,
              },
              { onConflict: "call_sid" },
            );
            if (error) throw error;
          }
        } catch (error) {
          console.error(
            "[voice-events] écriture impossible",
            event.event,
            event.event === "gateway_status" ? event.business_id : event.call_id,
            error,
          );
          // Violation de clé étrangère : business_id inconnu — erreur du client, pas du serveur.
          if (typeof error === "object" && error !== null && (error as { code?: string }).code === "23503") {
            return Response.json(
              { ok: false, error: "business_id inconnu : aucun compte AlloClient ne correspond." },
              { status: 400 },
            );
          }
          return Response.json({ ok: false, error: "Enregistrement impossible." }, { status: 500 });
        }

        console.log("[voice-events]", event.event, event.event === "gateway_status" ? event.business_id : event.call_id);
        return Response.json({ ok: true });
      },
      GET: async () =>
        new Response("Webhook passerelle vocale AlloClient (POST JSON, Authorization: Bearer …).", {
          status: 200,
        }),
    },
  },
});
