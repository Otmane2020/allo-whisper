import { createFileRoute } from "@tanstack/react-router";

import {
  PROCESS_PATH,
  gather,
  isValidTwilioSignature,
  origin,
  publicUrl,
  say,
  twiml,
} from "@/lib/twilio-core";

/**
 * Webhook vocal Twilio (accueil).
 * URL à renseigner dans Twilio (Phone Numbers > Voice > A call comes in, méthode POST) :
 *   https://allo-whisper.lovable.app/api/public/twilio-voice
 */

const GREETING =
  "Bonjour, bienvenue chez AlloClient. Je suis Emma, votre assistante virtuelle. Comment puis-je vous aider ?";

export const Route = createFileRoute("/api/public/twilio-voice")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const params = Object.fromEntries(new URLSearchParams(raw)) as Record<string, string>;
        const authToken = process.env["TWILIO_AUTH_TOKEN"];

        if (!authToken) return new Response("Twilio non configuré", { status: 503 });
        {
          const signature = request.headers.get("x-twilio-signature");
          if (!isValidTwilioSignature(authToken, signature, publicUrl(request), params)) {
            console.warn("[twilio-voice] signature invalide", params["CallSid"] ?? "inconnu");
            return new Response("Invalid signature", { status: 403 });
          }
        }

        const callSid = params["CallSid"] ?? "";
        const retry = new URL(request.url).searchParams.get("retry") === "1";

        console.log("[twilio-voice] appel", {
          callSid,
          from: params["From"],
          to: params["To"],
          status: params["CallStatus"],
          retry,
        });

        if (callSid) {
          try {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            await supabaseAdmin.from("calls").upsert(
              {
                call_sid: callSid,
                from_number: params["From"] ?? null,
                to_number: params["To"] ?? null,
                direction: params["Direction"]?.startsWith("outbound") ? "outbound" : "inbound",
                status: "en_cours",
              },
              { onConflict: "call_sid" },
            );
            if (!retry) {
              await supabaseAdmin
                .from("call_messages")
                .insert({ call_sid: callSid, role: "assistant", content: GREETING });
            }
          } catch (error) {
            console.error("[twilio-voice] journalisation impossible", error);
          }
        }

        const base = origin(request);
        const action = `${base}${PROCESS_PATH}`;
        const prompt = retry
          ? "Je n'ai pas bien entendu. Pouvez-vous reformuler votre demande ?"
          : GREETING;

        return twiml(
          gather(action, say(prompt)) +
            (retry
              ? say("Je n'ai rien entendu. Je vous souhaite une bonne journée, au revoir.") + "<Hangup/>"
              : `<Redirect method="POST">${base}/api/public/twilio-voice?retry=1</Redirect>`),
        );
      },
      GET: async () => new Response("Twilio voice webhook endpoint", { status: 200 }),
    },
  },
});
