import { createFileRoute } from "@tanstack/react-router";
import {
  validGatewaySecret,
  voiceToolRequest,
  validateToolArgs,
  SALES_BUSINESS_SENTINEL,
} from "@/lib/voice-tool-validation";

const buckets = new Map<string, { at: number; count: number }>();
const STANDARD_TOOLS = new Set(["search_pages", "search_catalog", "get_product", "check_stock", "get_order_status", "create_callback_request"]);

async function recordLearning(db: any, input: any, args: unknown, result: unknown, success: boolean) {
  const safeArgs = input.tool === "add_order_note"
    ? { order_number: String((args as any)?.order_number ?? "").slice(0, 100), note_redacted: true }
    : args;
  await db.from("voice_learning_events").insert({
    call_id: input.call_id,
    business_id: input.business_id === SALES_BUSINESS_SENTINEL ? null : input.business_id,
    prospect_id: input.prospect_id ?? null,
    call_purpose: input.call_purpose,
    event_type: "tool_call",
    tool_name: input.tool,
    payload: { arguments: safeArgs, result },
    outcome: success ? "success" : "failure",
  }).then(() => null, () => null);
}

function normalizeSearch(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function editDistanceAtMostOne(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return diff + (i < a.length || j < b.length ? 1 : 0) <= 1;
}

function fuzzyScore(query: string, value: string) {
  const q = normalizeSearch(query);
  const v = normalizeSearch(value);
  if (!q || !v) return 0;
  if (v.includes(q)) return 100;
  const queryTokens = q.split(" ").filter((token) => token.length > 2);
  const valueTokens = v.split(" ").filter((token) => token.length > 2);
  if (!queryTokens.length) return 0;
  let matched = 0;
  for (const token of queryTokens) {
    if (valueTokens.some((candidate) => candidate.includes(token) || token.includes(candidate) || editDistanceAtMostOne(token, candidate))) {
      matched += 1;
    }
  }
  return Math.round((matched / queryTokens.length) * 80);
}

async function fuzzyCatalogFallback(db: any, businessId: string, query: string) {
  const [{ data: stores, error: storesError }, { data, error }] = await Promise.all([
    db
      .from("stores")
      .select("id")
      .eq("user_id", businessId)
      .eq("status", "connected")
      .eq("access_products", true),
    db
      .from("voice_products")
      .select("id,title,category,description,attributes,price,currency,stock,updated_at,source_store_id")
      .eq("business_id", businessId)
      .order("updated_at", { ascending: false })
      .limit(120),
  ]);
  if (storesError) throw storesError;
  if (error) throw error;
  const allowedStoreIds = new Set((stores ?? []).map((store: any) => store.id));
  return (data ?? [])
    .filter((row: any) => !row.source_store_id || allowedStoreIds.has(row.source_store_id))
    .map((row: any) => ({
      row: {
        id: row.id,
        title: row.title,
        category: row.category,
        description: row.description,
        attributes: row.attributes,
        price: row.price,
        currency: row.currency,
        stock: row.stock,
        updated_at: row.updated_at,
      },
      score: fuzzyScore(query, [row.title, row.category, row.description, JSON.stringify(row.attributes ?? {})].join(" ")),
    }))
    .filter((item: any) => item.score >= 40)
    .sort((a: any, b: any) => b.score - a.score)
    .slice(0, 5)
    .map((item: any) => item.row);
}

async function fuzzyPagesFallback(db: any, businessId: string, query: string) {
  const [{ data: stores, error: storesError }, { data, error }] = await Promise.all([
    db
      .from("stores")
      .select("id")
      .eq("user_id", businessId)
      .eq("status", "connected")
      .eq("access_pages", true),
    db
      .from("voice_pages")
      .select("title,body,updated_at,source_store_id")
      .eq("business_id", businessId)
      .order("updated_at", { ascending: false })
      .limit(80),
  ]);
  if (storesError) throw storesError;
  if (error) throw error;
  const allowedStoreIds = new Set((stores ?? []).map((store: any) => store.id));
  return (data ?? [])
    .filter((row: any) => allowedStoreIds.has(row.source_store_id))
    .map((row: any) => ({
      row: {
        title: row.title,
        content: String(row.body ?? "").slice(0, 3000),
        updated_at: row.updated_at,
      },
      score: fuzzyScore(query, [row.title, row.body].join(" ")),
    }))
    .filter((item: any) => item.score >= 35)
    .sort((a: any, b: any) => b.score - a.score)
    .slice(0, 3)
    .map((item: any) => item.row);
}

function parseSlot(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  // Une heure sans fuseau prononcée au téléphone est une heure de Paris.
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(raw)) {
    const asUtc = new Date(raw.replace(" ", "T") + "Z");
    if (Number.isNaN(asUtc.getTime())) return null;
    const paris = new Date(asUtc.toLocaleString("en-US", { timeZone: "Europe/Paris" }));
    const utc = new Date(asUtc.toLocaleString("en-US", { timeZone: "UTC" }));
    return new Date(asUtc.getTime() - (paris.getTime() - utc.getTime()));
  }
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

type DemoMeetingSlot = { scheduled_at?: string | null; preferred_date?: string | null };

function meetingSlotValue(row: DemoMeetingSlot) {
  return row.scheduled_at || row.preferred_date || null;
}

function slotConflict(existing: DemoMeetingSlot[], candidate: Date) {
  return existing.some((row) => {
    const value = meetingSlotValue(row);
    if (!value) return false;
    const at = new Date(value);
    return !Number.isNaN(at.getTime()) && Math.abs(at.getTime() - candidate.getTime()) < 30 * 60 * 1000;
  });
}

const BEN_DEMO_EXPERT = "Ben";
const BEN_DEMO_TIMEZONE = "Europe/Paris";
const BEN_DEMO_SLOT_MINUTES = 30;
const BEN_DEMO_OPEN_MINUTE = 10 * 60;
const BEN_DEMO_LAST_START_MINUTE = 15 * 60;

const parisSlotFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BEN_DEMO_TIMEZONE,
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function benDemoSlotParts(candidate: Date) {
  const parts = Object.fromEntries(
    parisSlotFormatter
      .formatToParts(candidate)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return {
    weekday: String(parts["weekday"] ?? ""),
    hour: Number(parts["hour"] ?? -1),
    minute: Number(parts["minute"] ?? -1),
  };
}

function isBenDemoSlot(candidate: Date) {
  if (Number.isNaN(candidate.getTime())) return false;
  const { weekday, hour, minute } = benDemoSlotParts(candidate);
  if (!["Mon", "Tue", "Wed", "Thu", "Fri"].includes(weekday)) return false;
  if (![0, 30].includes(minute)) return false;
  const minuteOfDay = hour * 60 + minute;
  return minuteOfDay >= BEN_DEMO_OPEN_MINUTE && minuteOfDay <= BEN_DEMO_LAST_START_MINUTE;
}

function ceilToHalfHour(date: Date) {
  const rounded = new Date(date);
  rounded.setSeconds(0, 0);
  const minute = rounded.getMinutes();
  if (minute === 0 || minute === 30) return rounded;
  rounded.setMinutes(minute < 30 ? 30 : 60, 0, 0);
  return rounded;
}

function nextBenDemoSlots(requested: Date, existing: DemoMeetingSlot[], limit = 3) {
  const slots: Date[] = [];
  let candidate = ceilToHalfHour(requested);
  const horizon = new Date(requested.getTime() + 21 * 24 * 60 * 60 * 1000);
  while (candidate <= horizon && slots.length < limit) {
    if (candidate >= requested && isBenDemoSlot(candidate) && !slotConflict(existing, candidate)) {
      slots.push(new Date(candidate));
    }
    candidate = new Date(candidate.getTime() + BEN_DEMO_SLOT_MINUTES * 60 * 1000);
  }
  return slots;
}

async function executeTool(db: any, input: any, args: any) {
  if (input.tool === "find_recent_orders") {
    const { data: stores, error: storesError } = await db
      .from("stores")
      .select("id")
      .eq("user_id", input.business_id)
      .eq("status", "connected")
      .eq("access_orders", true);
    if (storesError) throw storesError;
    const allowedStoreIds = new Set((stores ?? []).map((store: any) => store.id));

    const { data, error } = await db
      .from("voice_orders")
      .select("reference,status,delivery_estimate,updated_at,source_store_id")
      .eq("business_id", input.business_id)
      .eq("identity_hash", args.identity_hash)
      .order("updated_at", { ascending: false })
      .limit(20);
    if (error) throw error;

    const orders = (data ?? [])
      .filter((row: any) => !row.source_store_id || allowedStoreIds.has(row.source_store_id))
      .slice(0, 3)
      .map((row: any) => ({
        reference: row.reference,
        status: row.status,
        delivery_estimate: row.delivery_estimate,
        updated_at: row.updated_at,
      }));

    return {
      success: true,
      verified: true,
      orders,
      count: orders.length,
      message: orders.length
        ? "Commandes récentes retrouvées pour cet e-mail."
        : "Aucune commande récente retrouvée pour cet e-mail.",
    };
  }

  if (input.tool === "search_pages") {
    const { data, error } = await db.rpc("voice_tool", {
      p_business: input.business_id,
      p_call: input.call_id,
      p_name: input.tool,
      p_args: args,
    });
    if (error) throw error;
    if (Array.isArray(data) && data.length > 0) return data;
    return fuzzyPagesFallback(db, input.business_id, String(args.query ?? ""));
  }

  if (input.tool === "search_catalog") {
    const { data, error } = await db.rpc("voice_tool", {
      p_business: input.business_id,
      p_call: input.call_id,
      p_name: input.tool,
      p_args: args,
    });
    if (error) throw error;
    if (Array.isArray(data) && data.length > 0) return data;
    return fuzzyCatalogFallback(db, input.business_id, String(args.query ?? ""));
  }

  if (input.tool === "add_order_note") {
    if (input.call_purpose !== "standard")
      return { success: false, saved: false, message: "Action interdite hors standard client." };
    const [{ appendVerifiedVoiceOrderNote }, { shopifyGraphql }] = await Promise.all([
      import("@/lib/voice-order-notes.server"),
      import("@/lib/stores.functions"),
    ]);
    return appendVerifiedVoiceOrderNote(db, input, args, shopifyGraphql);
  }

  if (STANDARD_TOOLS.has(input.tool)) {
    const { data, error } = await db.rpc("voice_tool", {
      p_business: input.business_id,
      p_call: input.call_id,
      p_name: input.tool,
      p_args: args,
    });
    if (error) throw error;
    return data;
  }

  if (input.tool === "create_customer_appointment") {
    const { data, error } = await db.from("customer_voice_appointments").insert({
      business_id: input.business_id,
      call_id: input.call_id,
      name: args.name,
      phone: args.phone,
      email: args.email || null,
      requested_at: args.preferred_date,
      preferred_date: args.preferred_date,
      reason: args.reason,
      status: "requested",
    }).select("id,status").single();
    if (error) throw error;
    return { success: true, appointment: data, message: "Demande de rendez-vous enregistrée." };
  }

  if (input.tool === "get_sales_calendar_availability") {
    const candidate = parseSlot(args.preferred_date);
    const requested = candidate && candidate.getTime() > Date.now() ? candidate : new Date();
    const { data, error } = await db.from("public_demo_meetings")
      .select("preferred_date,status")
      .in("status", ["requested", "confirmed"])
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw error;
    const existing = data ?? [];
    const candidates = nextBenDemoSlots(requested, existing).map((candidate) => candidate.toISOString());
    return {
      success: true,
      expert: BEN_DEMO_EXPERT,
      timezone: BEN_DEMO_TIMEZONE,
      duration_minutes: BEN_DEMO_SLOT_MINUTES,
      availability_rule: "Lundi au vendredi, 10:00–15:30 heure de Paris. Dernier départ à 15:00.",
      requested_period: requested.toISOString(),
      available_slots: candidates,
      guaranteed: false, // Créneaux proposés, pas encore réservés.
      message: candidates.length
        ? "Créneaux disponibles avec Ben. Propose-en au maximum deux, puis réserve celui choisi."
        : "Aucun créneau libre avec Ben dans les 21 prochains jours ouvrés.",
    };
  }

  if (input.tool === "request_sales_demo") {
    const scheduled = parseSlot(args.preferred_date);
    if (!scheduled || scheduled.getTime() <= Date.now())
      return { success: false, message: "Créneau passé ou invalide : aucun rendez-vous réservé." };
    if (!isBenDemoSlot(scheduled)) {
      return {
        success: false,
        outside_hours: true,
        expert: BEN_DEMO_EXPERT,
        message: "Ben est disponible pour les démos du lundi au vendredi de 10:00 à 15:30, heure de Paris, par créneaux de 30 minutes.",
      };
    }
    const { data: conflicts, error: conflictError } = await db.from("public_demo_meetings")
      .select("preferred_date,status")
      .in("status", ["requested", "confirmed"])
      .order("created_at", { ascending: true })
      .limit(500);
    if (conflictError) throw conflictError;
    if (slotConflict(conflicts ?? [], scheduled)) {
      const alternatives = nextBenDemoSlots(
        new Date(scheduled.getTime() + BEN_DEMO_SLOT_MINUTES * 60 * 1000),
        conflicts ?? [],
        3,
      ).map((candidate) => candidate.toISOString());
      return {
        success: false,
        conflict: true,
        available_slots: alternatives,
        message: alternatives.length
          ? "Ce créneau vient d'être pris. Proposez l'un des créneaux alternatifs retournés."
          : "Ce créneau vient d'être pris. Consultez de nouveau les disponibilités.",
      };
    }
    // Les colonnes e-mail/téléphone/activité sont obligatoires : jamais de valeur nulle,
    // sinon l'insertion échoue et le rendez-vous n'apparaît pas dans l'agenda.
    const emailConfirmed = Boolean(args.email);
    const row = {
      name: args.name || "Prospect Allô Client",
      email: args.email || "",
      phone: args.phone || "",
      activity: args.activity || "",
      preferred_date: scheduled.toISOString(),
      scheduled_at: scheduled.toISOString(),
      call_id: input.call_id,
      source: input.call_purpose,
      prospect_id: input.prospect_id ?? null,
      need: args.need || "Démonstration Allô Client",
      note: [args.note, "Expert démo : Ben"].filter(Boolean).join(" · "),
      status: emailConfirmed ? "confirmed" : "requested",
    };

    let data: any;
    let error: any;
    ({ data, error } = await db
      .from("public_demo_meetings")
      .insert(row)
      .select("id,status,preferred_date,scheduled_at")
      .single());

    // Compatibilité temporaire avec une base qui n'aurait pas encore reçu scheduled_at.
    if (error && /scheduled_at/i.test(String(error.message ?? ""))) {
      const { scheduled_at: _scheduledAt, ...legacyRow } = row;
      ({ data, error } = await db
        .from("public_demo_meetings")
        .insert(legacyRow)
        .select("id,status,preferred_date")
        .single());
    }
    if (error) throw error;

    let crmUpdated = !input.prospect_id;
    if (input.prospect_id) {
      const { error: crmError } = await db
        .from("sales_prospects")
        .update({
          status: emailConfirmed ? "demo_planifiee" : "plus_tard",
          funnel_stage: emailConfirmed ? "demo_planifiee" : "plus_tard",
          last_action: (emailConfirmed ? "Démo confirmée avec Ben le " : "Demande de démo, e-mail à confirmer pour le ") + scheduled.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.prospect_id);
      crmUpdated = !crmError;
      if (crmError) console.error("[sales-demo] meeting saved but CRM update failed", crmError.message);
    }

    const when = new Intl.DateTimeFormat("fr-FR", {
      timeZone: BEN_DEMO_TIMEZONE,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(scheduled);

    // Une réservation déjà écrite en base ne doit pas être annoncée comme
    // échouée si le fournisseur mail est temporairement indisponible.
    let emailSent = false;
    let emailError: string | null = emailConfirmed ? "send_unavailable" : "email_missing";
    if (emailConfirmed) {
      try {
        const { sendEmail, emailTemplates } = await import("@/lib/email.server");
        const mail = emailTemplates.salesDemoConfirmed(args.name || "client", when, BEN_DEMO_EXPERT);
        const result = await sendEmail({
          to: args.email,
          subject: mail.subject,
          html: mail.html,
          label: "sales-demo-confirmed",
          idempotencyKey: `sales-demo-${data.id}`,
        });
        emailSent = result.ok;
        emailError = result.ok ? null : String(result.error ?? "send_failed");
      } catch (e) {
        emailError = "send_failed";
        console.error("[sales-demo] booking saved but confirmation email failed", e);
      }
    }

    return {
      success: true,
      confirmed: emailConfirmed,
      request: data,
      expert: BEN_DEMO_EXPERT,
      timezone: BEN_DEMO_TIMEZONE,
      duration_minutes: BEN_DEMO_SLOT_MINUTES,
      guaranteed: emailConfirmed,
      scheduled_at: scheduled.toISOString(),
      email: args.email,
      email_sent: emailSent,
      email_error: emailError,
      crm_updated: crmUpdated,
      message: !emailConfirmed
        ? "Demande de démonstration enregistrée dans Rendez-vous et demandes, au statut requested. Il manque l'e-mail exact pour confirmer le rendez-vous et envoyer la confirmation. Ne dis pas que la démo est confirmée."
        : emailSent
          ? "Rendez-vous confirmé avec Ben et e-mail de confirmation envoyé."
          : "Rendez-vous confirmé avec Ben, mais l'e-mail de confirmation n'a pas pu être envoyé.",
    };
  }

  if (!input.prospect_id) throw new Error("prospect_required");
  if (input.tool === "update_prospect_status") {
    const outcomeMap: Record<string, string> = {
      appointment_booked: "demo_planifiee",
      not_interested: "pas_interesse",
      callback_requested: "plus_tard",
      other: "contacte",
    };
    const outcome = String((args as { outcome?: unknown }).outcome);
    const mapped = outcomeMap[outcome] ?? "contacte";
    if (outcome === "appointment_booked") {
      // A verbal promise or a status tool cannot confirm a meeting.
      // Only a successful request_sales_demo entry in the agenda can.
      const { data: bookings, error: bookingError } = await db
        .from("public_demo_meetings")
        .select("id")
        .eq("prospect_id", input.prospect_id)
        .eq("call_id", input.call_id)
        .eq("status", "confirmed")
        .limit(1);
      if (bookingError) throw bookingError;
      if (!bookings?.length) {
        return {
          success: false,
          booking_not_found: true,
          message: "Aucune réservation confirmée : utilisez d'abord get_sales_calendar_availability et request_sales_demo. Ne promettez ni rendez-vous ni e-mail.",
        };
      }
    }
    const { error } = await db.from("sales_prospects")
      .update({ status: mapped, funnel_stage: mapped, updated_at: new Date().toISOString() })
      .eq("id", input.prospect_id);
    if (error) throw error;
    return { success: true, status: mapped };
  }
  if (input.tool === "add_prospect_note") {
    const { data: prospect, error: readError } = await db.from("sales_prospects").select("notes").eq("id", input.prospect_id).single();
    if (readError) throw readError;
    const notes = [prospect?.notes, args.note].filter(Boolean).join("\n").slice(-8000);
    const { error } = await db.from("sales_prospects").update({ notes }).eq("id", input.prospect_id);
    if (error) throw error;
    return { success: true };
  }
  if (input.tool === "schedule_sales_callback") {
    const when = parseSlot(args.callback_at);
    const { error } = await db.from("sales_prospects").update({
      status: "plus_tard",
      funnel_stage: "plus_tard",
      next_follow_up_at: when ? when.toISOString() : null,
      last_action: "Rappel demandé" + (args.note ? " : " + String(args.note).slice(0, 300) : ""),
      updated_at: new Date().toISOString(),
    }).eq("id", input.prospect_id);
    if (error) throw error;
    return { success: true, callback_at: when ? when.toISOString() : args.callback_at };
  }
  if (input.tool === "mark_do_not_contact") {
    const { error } = await db.from("sales_prospects").update({
      status: "do_not_call",
      funnel_stage: "pas_interesse",
      do_not_contact: true,
      last_action: "Ne plus contacter" + (args.reason ? " : " + String(args.reason).slice(0, 300) : ""),
      updated_at: new Date().toISOString(),
    }).eq("id", input.prospect_id);
    if (error) throw error;
    return { success: true, status: "do_not_call" };
  }
  throw new Error("unsupported_tool");
}

export const Route = createFileRoute("/api/public/telephony/tools")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        if (!validGatewaySecret(token, process.env["VOICE_GATEWAY_SECRET"]))
          return Response.json({ error: "Non autorisé" }, { status: 401 });
        try {
          const raw = await request.text();
          if (raw.length > 10_000) return Response.json({ error: "Requête trop volumineuse" }, { status: 413 });
          const input = voiceToolRequest.parse(JSON.parse(raw));
          const args = validateToolArgs(input.tool, input.arguments);
          const now = Date.now();
          for (const [key, value] of buckets) if (now - value.at > 60_000) buckets.delete(key);
          const key = `${input.call_purpose}:${input.business_id}:${input.prospect_id ?? "-"}`;
          const bucket = buckets.get(key) ?? { at: now, count: 0 };
          buckets.set(key, bucket);
          if (++bucket.count > 120) return Response.json({ error: "Limite atteinte" }, { status: 429 });

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const db = supabaseAdmin as any;
          try {
            const result = await executeTool(db, input, args);
            // Await the trace in a serverless handler; otherwise a response may
            // finish before the tool outcome is persisted for diagnosis.
            await recordLearning(db, input, args, result, result?.success !== false);
            return Response.json({ ok: true, result });
          } catch (error) {
            console.error("[voice-tool] execution failed", input.call_purpose, input.tool, error);
            await recordLearning(db, input, args, { error: "execution_failed" }, false);
            return Response.json({ error: "Outil indisponible ou action non confirmée" }, { status: 503 });
          }
        } catch {
          return Response.json({ error: "Paramètres invalides" }, { status: 400 });
        }
      },
    },
  },
});
