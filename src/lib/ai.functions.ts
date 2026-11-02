import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireApprovedStandard } from "@/integrations/supabase/customer-access-middleware";

const PRIMARY_MODEL = "openai/gpt-6-astra";
const FALLBACK_MODEL = "google/gemini-3.8-flash";

async function callPrimary(apiKey: string, system: string, question: string) {
  const response = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: PRIMARY_MODEL,
      instructions: system,
      input: question,
      stream: true,
      store: false,
      reasoning: { effort: "low" },
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`primary ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";

  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "[DONE]") continue;
      try {
        const event = JSON.parse(raw) as { type?: string; delta?: string };
        if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
          text += event.delta;
        }
      } catch {
        // ignore partial events
      }
    }
  }

  if (!text.trim()) throw new Error("primary returned empty text");
  return text.trim();
}

async function callFallback(apiKey: string, system: string, question: string) {
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: FALLBACK_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: question },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`${response.status}: ${(await response.text()).slice(0, 200)}`);
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return payload.choices?.[0]?.message?.content?.trim() ?? "";
}

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireApprovedStandard])
  .inputValidator((input: unknown) =>
    z
      .object({
        question: z.string().min(2).max(2000),
        context: z.string().max(8000),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env['LOVABLE_API_KEY'];
    if (!apiKey) {
      return { ok: false as const, model: "", answer: "", message: "Le service IA n'est pas configuré." };
    }

    const system = [
      "Tu es l'assistant SAV d'AlloClient pour des boutiques en ligne françaises.",
      "Tu réponds en français, de façon courte, concrète et polie.",
      "Tu t'appuies uniquement sur les données de boutique fournies ci-dessous ; si l'information manque, dis-le et propose l'action suivante.",
      "Données disponibles (commandes, produits, pages de la boutique connectée) :",
      data.context || "Aucune donnée de boutique n'est connectée pour l'instant.",
    ].join("\n");

    try {
      const answer = await callPrimary(apiKey, system, data.question);
      return { ok: true as const, model: PRIMARY_MODEL, answer, message: "" };
    } catch (primaryError) {
      console.error("AI primary failed", primaryError);
      try {
        const answer = await callFallback(apiKey, system, data.question);
        if (!answer) throw new Error("empty fallback answer");
        return { ok: true as const, model: FALLBACK_MODEL, answer, message: "" };
      } catch (fallbackError) {
        const message = fallbackError instanceof Error ? fallbackError.message : "Erreur inconnue";
        console.error("AI fallback failed", fallbackError);
        return { ok: false as const, model: "", answer: "", message };
      }
    }
  });
