import { createFileRoute } from "@tanstack/react-router";
import {
  validGatewaySecret,
  voiceToolRequest,
  validateToolArgs,
} from "@/lib/voice-tool-validation";
const buckets = new Map<string, { at: number; count: number }>();
export const Route = createFileRoute("/api/public/telephony/tools")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const header = request.headers.get("authorization") ?? "";
        const token = header.startsWith("Bearer ") ? header.slice(7) : "";
        if (!validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]))
          return Response.json({ error: "Non autorisé" }, { status: 401 });
        try {
          const raw = await request.text();
          if (raw.length > 10000)
            return Response.json({ error: "Requête trop volumineuse" }, { status: 413 });
          const input = voiceToolRequest.parse(JSON.parse(raw));
          const args = validateToolArgs(input.name, input.args);
          const now = Date.now();
          for (const [key, value] of buckets) if (now - value.at > 60000) buckets.delete(key);
          const key = `${input.business_id}:${input.call_purpose ?? "standard"}`,
            bucket = buckets.get(key) ?? { at: now, count: 0 };
          buckets.set(key, bucket);
          if (++bucket.count > 120)
            return Response.json({ error: "Limite atteinte" }, { status: 429 });
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const logLearning = async (eventType: string, payload: Record<string, unknown> = {}) => {
            await supabaseAdmin.from("voice_learning_events").insert({
              business_id: input.business_id === "00000000-0000-0000-0000-000000000000" ? null : input.business_id,
              call_id: input.call_id,
              call_purpose: input.call_purpose ?? null,
              prospect_id: input.prospect_id ?? null,
              event_type: eventType,
              payload,
            }).then(() => undefined, () => undefined);
          };
          const requireColdProspect = () =>
            input.call_purpose === "cold_prospecting" && Boolean(input.prospect_id);

          if (input.name === "get_sales_calendar_availability") {
            const { data: meetings } = await supabaseAdmin
              .from("public_demo_meetings")
              .select("preferred_date,status")
              .in("status", ["requested", "confirmed"])
              .order("created_at", { ascending: false })
              .limit(50);
            await logLearning("calendar_checked", { preferred_period: (args as { preferred_period?: string }).preferred_period ?? null });
            return Response.json({ ok: true, result: { message: "Consulte les demandes existantes avant de proposer un créneau. Les créneaux restent à confirmer tant qu'aucun calendrier connecté ne les a validés.", existing_requests: meetings ?? [] } });
          }
          if (input.name === "update_prospect_status") {
            if (!requireColdProspect()) return Response.json({ error: "Action réservée à la prospection froide" }, { status: 403 });
            const status = (args as { status: string }).status;
            const stage = status === "appointment_booked" ? "demo_planifiee" : status === "not_interested" ? "pas_interesse" : status === "callback_requested" ? "plus_tard" : "contacte";
            const { error } = await supabaseAdmin.from("sales_prospects").update({ status, funnel_stage: stage, updated_at: new Date().toISOString() }).eq("id", input.prospect_id!);
            if (error) return Response.json({ error: "Statut non mis à jour" }, { status: 503 });
            await logLearning("prospect_status_updated", { status, stage });
            return Response.json({ ok: true, result: { status, stage } });
          }
          if (input.name === "add_prospect_note") {
            if (!requireColdProspect()) return Response.json({ error: "Action réservée à la prospection froide" }, { status: 403 });
            const note = (args as { note: string }).note;
            const { data: prospect } = await supabaseAdmin.from("sales_prospects").select("notes").eq("id", input.prospect_id!).single();
            const notes = [prospect?.notes, `[${new Date().toLocaleDateString("fr-FR")}] Olivia : ${note}`].filter(Boolean).join("\n\n").slice(-8000);
            const { error } = await supabaseAdmin.from("sales_prospects").update({ notes, last_action: "Note ajoutée automatiquement par Olivia", updated_at: new Date().toISOString() }).eq("id", input.prospect_id!);
            if (error) return Response.json({ error: "Note non enregistrée" }, { status: 503 });
            await logLearning("prospect_note_added", { note });
            return Response.json({ ok: true, result: { message: "Note ajoutée." } });
          }
          if (input.name === "schedule_sales_callback") {
            if (!requireColdProspect()) return Response.json({ error: "Action réservée à la prospection froide" }, { status: 403 });
            const callback = args as { requested_at: string; note?: string };
            const { error } = await supabaseAdmin.from("sales_prospects").update({ status: "callback_requested", funnel_stage: "plus_tard", next_followup_date: callback.requested_at.slice(0, 10), last_action: `Rappel demandé : ${callback.requested_at}`, updated_at: new Date().toISOString() }).eq("id", input.prospect_id!);
            if (error) return Response.json({ error: "Rappel non enregistré" }, { status: 503 });
            await logLearning("sales_callback_requested", callback);
            return Response.json({ ok: true, result: { message: "Rappel commercial enregistré.", requested_at: callback.requested_at } });
          }
          if (input.name === "mark_do_not_contact") {
            if (!requireColdProspect()) return Response.json({ error: "Action réservée à la prospection froide" }, { status: 403 });
            const reason = (args as { reason?: string }).reason ?? "Demande explicite pendant l'appel";
            const { error } = await supabaseAdmin.from("sales_prospects").update({ do_not_contact: true, status: "do_not_call", funnel_stage: "pas_interesse", next_followup_date: null, last_action: reason, updated_at: new Date().toISOString() }).eq("id", input.prospect_id!);
            if (error) return Response.json({ error: "Blocage non enregistré" }, { status: 503 });
            await logLearning("do_not_contact", { reason });
            return Response.json({ ok: true, result: { message: "Prospect marqué ne plus contacter." } });
          }
          if (input.name === "create_customer_appointment") {
            if (input.call_purpose === "cold_prospecting" || input.call_purpose === "public_prospecting")
              return Response.json({ error: "Utilisez le rendez-vous commercial AlloClient" }, { status: 403 });
            const appointment = args as { name: string; phone: string; requested_at: string; reason: string };
            const { data: row, error } = await supabaseAdmin.from("customer_voice_appointments").insert({ business_id: input.business_id, call_id: input.call_id, ...appointment }).select("id,status").single();
            if (error) return Response.json({ error: "Rendez-vous non enregistré" }, { status: 503 });
            await logLearning("customer_appointment_requested", { appointment_id: row.id, reason: appointment.reason });
            return Response.json({ ok: true, result: { id: row.id, status: row.status, message: "Demande de rendez-vous enregistrée. Le créneau reste à confirmer par l'entreprise." } });
          }
          if (input.name === "request_sales_demo") {
            if (input.call_purpose !== "public_prospecting" && input.call_purpose !== "cold_prospecting") return Response.json({ error: "Action réservée aux parcours commerciaux" }, { status: 403 });
            const demo = args as {
              name: string;
              email: string;
              phone: string;
              activity: string;
              preferred_date: string;
              need?: string;
              note?: string;
            };
            const { data: meeting, error: meetingError } = await supabaseAdmin
              .from("public_demo_meetings")
              .insert({
                name: demo.name,
                email: demo.email,
                phone: demo.phone,
                activity: demo.activity,
                preferred_date: demo.preferred_date,
                call_id: input.call_id,
                source: input.call_purpose === "cold_prospecting" ? "cold_call" : "landing",
                prospect_id: input.prospect_id ?? null,
                need: demo.need ?? null,
                note: demo.note ?? null,
              })
              .select("id,preferred_date")
              .single();
            if (meetingError) return Response.json({ error: "Demande non enregistrée" }, { status: 503 });
            if (input.prospect_id && input.call_purpose === "cold_prospecting") {
              await supabaseAdmin.from("sales_prospects").update({ status: "appointment_booked", funnel_stage: "demo_planifiee", last_action: `Rendez-vous démo demandé : ${demo.preferred_date}`, updated_at: new Date().toISOString() }).eq("id", input.prospect_id);
            }
            await logLearning("sales_demo_requested", { meeting_id: meeting.id, source: input.call_purpose, need: demo.need ?? null });
            const { sendEmail } = await import("@/lib/email.server");
            const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
            const safe = (value: string) => value.replace(/[&<>"']/g, (c) => escapes[c] ?? c);
            const html = `<h2>Demande de démonstration AlloClient</h2><p>Bonjour ${safe(demo.name)},</p><p>Votre demande est enregistrée pour le créneau souhaité : <strong>${safe(demo.preferred_date)}</strong>.</p><p>Un responsable commercial AlloClient vous confirmera le rendez-vous par e-mail.</p>`;
            await Promise.all([
              sendEmail({ to: demo.email, subject: "Votre demande de démonstration AlloClient", html }),
              sendEmail({ to: "oben.rockman@gmail.com", subject: "Nouvelle demande de démonstration commerciale", html: `<h2>Nouveau prospect</h2><p><b>Nom :</b> ${safe(demo.name)}</p><p><b>E-mail :</b> ${safe(demo.email)}</p><p><b>Téléphone :</b> ${safe(demo.phone)}</p><p><b>Activité :</b> ${safe(demo.activity)}</p><p><b>Créneau :</b> ${safe(demo.preferred_date)}</p>` }),
            ]);
            return Response.json({ ok: true, result: { message: "La demande de démonstration est enregistrée. Un responsable commercial vous confirme le créneau par e-mail.", id: meeting.id } });
          }
          const { data, error } = await supabaseAdmin.rpc("voice_tool", {
            p_business: input.business_id,
            p_call: input.call_id,
            p_name: input.name,
            p_args: args,
          });
          if (error)
            return Response.json(
              { error: "Outil indisponible ou appel non autorisé" },
              { status: 503 },
            );
          return Response.json({ ok: true, result: data });
        } catch {
          return Response.json({ error: "Paramètres invalides" }, { status: 400 });
        }
      },
    },
  },
});
