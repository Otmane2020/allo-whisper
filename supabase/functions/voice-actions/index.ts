import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const secret = Deno.env.get("VOICE_GATEWAY_SECRET") ?? "";
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Non autorisé" }, { status: 401, headers: cors });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  try {
    const body = await req.json();
    const { action, prospect_id, call_id, call_purpose, args = {} } = body;
    if (action === "update_prospect_status" && prospect_id) {
      const { error } = await supabase.from("sales_prospects").update({ status: args.status, updated_at: new Date().toISOString() }).eq("id", prospect_id);
      if (error) throw error;
    } else if (action === "add_prospect_note" && prospect_id) {
      const { data } = await supabase.from("sales_prospects").select("notes").eq("id", prospect_id).single();
      const notes = [data?.notes, `[${new Date().toLocaleDateString("fr-FR")}] Olivia : ${args.note}`].filter(Boolean).join("\n\n").slice(-8000);
      const { error } = await supabase.from("sales_prospects").update({ notes, updated_at: new Date().toISOString() }).eq("id", prospect_id);
      if (error) throw error;
    } else if (action === "mark_do_not_contact" && prospect_id) {
      const { error } = await supabase.from("sales_prospects").update({ do_not_contact: true, status: "do_not_call", next_followup_date: null, updated_at: new Date().toISOString() }).eq("id", prospect_id);
      if (error) throw error;
    } else if (action === "request_sales_demo") {
      const { data, error } = await supabase.from("public_demo_meetings").insert({ ...args, call_id, source: call_purpose === "cold_prospecting" ? "cold_call" : "landing", prospect_id: prospect_id ?? null }).select("id,status").single();
      if (error) throw error;
      return Response.json({ ok: true, result: data }, { headers: cors });
    } else return Response.json({ error: "Action inconnue" }, { status: 400, headers: cors });
    await supabase.from("voice_learning_events").insert({ call_id, call_purpose, prospect_id: prospect_id ?? null, event_type: action, payload: args });
    return Response.json({ ok: true }, { headers: cors });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Erreur" }, { status: 400, headers: cors });
  }
});
