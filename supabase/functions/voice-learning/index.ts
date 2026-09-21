import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
Deno.serve(async (req) => {
  const secret = Deno.env.get("VOICE_GATEWAY_SECRET") ?? "";
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Non autorisé" }, { status: 401 });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await supabase.from("voice_learning_events").select("call_purpose,event_type,payload,created_at").order("created_at", { ascending: false }).limit(1000);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const summary = (data ?? []).reduce((acc: Record<string, number>, e) => { const k = `${e.call_purpose ?? "standard"}:${e.event_type}`; acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});
  return Response.json({ ok: true, summary, sample_size: data?.length ?? 0, mode: "analysis_only", note: "Aucune modification automatique des prompts de production." });
});
