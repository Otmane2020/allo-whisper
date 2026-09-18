export const LOCAL_REPLY =
  "Je rencontre un petit problème technique. Je peux transmettre votre demande à un conseiller.";
export function vocalText(text) {
  return (
    String(text ?? "")
      .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, "")
      .replace(/[*#`_]/g, "")
      .trim()
      .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ÿ])/)
      .slice(0, 3)
      .join(" ")
      .slice(0, 700) || LOCAL_REPLY
  );
}
export async function complete(cfg, messages, tools = [], signal, fetcher = fetch) {
  const deadline = Date.now() + (cfg.openrouterTimeoutMs ?? 3500);
  const models = [cfg.openrouterPrimaryModel, cfg.openrouterFallbackModel].filter(Boolean);
  if (!cfg.openrouterApiKey) return { role: "assistant", content: LOCAL_REPLY, local: true };
  for (let i = 0; i < models.length; i++) {
    if (signal?.aborted) throw signal.reason;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const timeout = AbortSignal.timeout(
      Math.max(1, Math.floor(i === 0 && models.length > 1 ? remaining * 0.7 : remaining)),
    );
    try {
      const res = await fetcher("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: {
          Authorization: `Bearer ${cfg.openrouterApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: models[i],
          messages,
          ...(tools.length ? { tools, tool_choice: "auto" } : {}),
          temperature: 0.4,
          max_tokens: 220,
          reasoning: { enabled: false, exclude: true },
          provider: { require_parameters: true },
        }),
      });
      if (!res.ok) continue;
      const result = (await res.json()).choices?.[0]?.message;
      if (!result || (!result.content && !result.tool_calls?.length)) continue;
      cfg.onServiceStatus?.("openrouter", true);
      return {
        role: "assistant",
        content: result.content ? vocalText(result.content) : null,
        ...(result.tool_calls?.length ? { tool_calls: result.tool_calls.slice(0, 3) } : {}),
        model: models[i],
      };
    } catch {
      if (signal?.aborted) throw signal.reason;
    }
  }
  cfg.onServiceStatus?.("openrouter", false);
  return { role: "assistant", content: LOCAL_REPLY, local: true };
}
