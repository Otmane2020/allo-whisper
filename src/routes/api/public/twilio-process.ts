import { createFileRoute } from "@tanstack/react-router";

import {
  PROCESS_PATH,
  VOICE_PATH,
  gather,
  isValidTwilioSignature,
  origin,
  publicUrl,
  say,
  twiml,
} from "@/lib/twilio-core";

const PRIMARY_MODEL = "openai/gpt-6-astra";
const FALLBACK_MODEL = "google/gemini-3.8-flash";

const SYSTEM_PROMPT = [
  "Tu es Emma, l'assistante téléphonique du service client d'une boutique en ligne française.",
  "Tu réponds en français, avec vouvoiement, de façon chaleureuse et efficace.",
  "Chaque réponse fait au maximum deux phrases courtes, adaptées à une lecture vocale (pas de listes, pas d'emoji, pas de balise).",
  "Tu peux renseigner sur le suivi d'une commande, les délais de livraison, les retours et remboursements, les horaires, et proposer un transfert vers un conseiller.",
  "Si tu n'as pas l'information, dis-le simplement et propose l'action suivante.",
  "Quand le client dit au revoir ou que la demande est terminée, termine par une formule de politesse et ajoute le marqueur [FIN] à la toute fin de ta réponse.",
].join(" ");

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

async function askModel(apiKey: string, messages: ChatMessage[], model: string) {
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({ model, messages }),
  });
  if (!response.ok) {
    throw new Error(`${model} ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new Error(`${model} a renvoyé une réponse vide`);
  return text;
}

export const Route = createFileRoute("/api/public/twilio-process")({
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
            console.warn("[twilio-process] signature invalide", params["CallSid"] ?? "inconnu");
            return new Response("Invalid signature", { status: 403 });
          }
        }

        const base = origin(request);
        const action = `${base}${PROCESS_PATH}`;
        const callSid = params["CallSid"] ?? "";
        const speech = (params["SpeechResult"] ?? "").trim();
        const confidence = Number.parseFloat(params["Confidence"] ?? "");

        console.log("[twilio-process] tour de parole", {
          callSid,
          from: params["From"],
          to: params["To"],
          hasSpeech: speech.length > 0,
          confidence: Number.isFinite(confidence) ? confidence : null,
        });

        if (!speech) {
          return twiml(`<Redirect method="POST">${base}${VOICE_PATH}?retry=1</Redirect>`);
        }

        let history: ChatMessage[] = [];
        let admin: typeof import("@/integrations/supabase/client.server") | null = null;
        try {
          admin = await import("@/integrations/supabase/client.server");
          const { data } = await admin.supabaseAdmin
            .from("call_messages")
            .select("role, content")
            .eq("call_sid", callSid)
            .order("created_at", { ascending: true })
            .limit(20);
          history = (data ?? []).map((row) => ({
            role: row.role === "caller" ? ("user" as const) : ("assistant" as const),
            content: row.content,
          }));
          await admin.supabaseAdmin.from("call_messages").insert({
            call_sid: callSid,
            role: "caller",
            content: speech,
            confidence: Number.isFinite(confidence) ? confidence : null,
          });
        } catch (error) {
          console.error("[twilio-process] lecture/écriture historique impossible", error);
        }

        const apiKey = process.env["LOVABLE_API_KEY"];
        let answer =
          "Je rencontre un souci technique pour vous répondre. Un conseiller vous rappellera très vite.";
        let finished = !apiKey;

        if (apiKey) {
          const messages: ChatMessage[] = [
            { role: "system", content: SYSTEM_PROMPT },
            ...history,
            { role: "user", content: speech },
          ];
          try {
            answer = await askModel(apiKey, messages, PRIMARY_MODEL);
          } catch (primaryError) {
            console.error("[twilio-process] modèle principal indisponible", primaryError);
            try {
              answer = await askModel(apiKey, messages, FALLBACK_MODEL);
            } catch (fallbackError) {
              console.error("[twilio-process] modèle de secours indisponible", fallbackError);
              finished = true;
            }
          }
        }

        if (answer.includes("[FIN]")) {
          finished = true;
          answer = answer.replace(/\[FIN\]/g, "").trim();
        }

        if (admin && callSid) {
          try {
            await admin.supabaseAdmin
              .from("call_messages")
              .insert({ call_sid: callSid, role: "assistant", content: answer });
            if (finished) {
              await admin.supabaseAdmin
                .from("calls")
                .update({ status: "termine", ended_at: new Date().toISOString(), summary: answer })
                .eq("call_sid", callSid);
            }
          } catch (error) {
            console.error("[twilio-process] journalisation réponse impossible", error);
          }
        }

        if (finished) {
          return twiml(say(answer) + "<Hangup/>");
        }

        return twiml(
          gather(action, say(answer)) + `<Redirect method="POST">${base}${VOICE_PATH}?retry=1</Redirect>`,
        );
      },
      GET: async () => new Response("Twilio process webhook endpoint", { status: 200 }),
    },
  },
});
