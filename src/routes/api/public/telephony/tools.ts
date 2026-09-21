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
          const key = input.business_id,
            bucket = buckets.get(key) ?? { at: now, count: 0 };
          buckets.set(key, bucket);
          if (++bucket.count > 120)
            return Response.json({ error: "Limite atteinte" }, { status: 429 });
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          if (input.name === "request_sales_demo") {
            const demo = args as {
              name: string;
              email: string;
              phone: string;
              activity: string;
              preferred_date: string;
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
              })
              .select("id,preferred_date")
              .single();
            if (meetingError) return Response.json({ error: "Demande non enregistrée" }, { status: 503 });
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
