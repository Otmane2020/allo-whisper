import { timingSafeEqual } from "crypto";

import { createFileRoute } from "@tanstack/react-router";

/**
 * Endpoint appelé par la passerelle Asterisk/Node.js lors d'un appel entrant
 * sur la ligne téléphonique : elle récupère la configuration téléphonique du client
 * (accueil, voix, attente, musique, transfert, hors horaires).
 *
 * Authentification : en-tête `Authorization: Bearer <VOICE_GATEWAY_SECRET>`
 * (le même secret que pour /api/public/voice-events).
 *
 * GET /api/telephony/config/{businessId}
 */
function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

const compactContextText = (value: unknown, max = 900) =>
  String(value ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export const Route = createFileRoute("/api/telephony/config/$businessId")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const secret = process.env["VOICE_GATEWAY_SECRET"];
        if (!secret) {
          return Response.json(
            { ok: false, error: "Passerelle non configurée (secret manquant côté AlloClient)." },
            { status: 503 },
          );
        }
        const token = bearerToken(request);
        const left = Buffer.from(token);
        const right = Buffer.from(secret);
        if (left.length !== right.length || !timingSafeEqual(left, right)) {
          return Response.json({ ok: false, error: "Signature invalide." }, { status: 401 });
        }

        const businessId = params.businessId;
        if (!/^[0-9a-fA-F-]{36}$/.test(businessId)) {
          return Response.json(
            { ok: false, error: "Identifiant d'entreprise invalide." },
            { status: 400 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("telephony_configs")
          .select("*")
          .eq("business_id", businessId)
          .maybeSingle();
        if (error) {
          console.error("[telephony-config] lecture impossible", error.message);
          return Response.json({ ok: false, error: "Lecture impossible." }, { status: 500 });
        }
        if (!data) {
          return Response.json(
            { ok: false, error: "Aucune configuration pour cette entreprise." },
            { status: 404 },
          );
        }

        let usage;
        try {
          const { loadBusinessUsage } = await import("@/lib/usage.server");
          usage = await loadBusinessUsage(businessId);
        } catch (usageError) {
          console.error("[telephony-config] quota indisponible", usageError);
          return Response.json(
            { ok: false, error: "Contrôle de consommation indisponible." },
            { status: 503 },
          );
        }

        const { data: profile, error: profileError } = await supabaseAdmin
          .from("profiles")
          .select("company_name,agent_settings")
          .eq("id", businessId)
          .maybeSingle();
        if (profileError || !profile) {
          return Response.json(
            { ok: false, error: "Configuration de l'agent indisponible." },
            { status: 503 },
          );
        }
        const agentSettings =
          profile.agent_settings &&
          typeof profile.agent_settings === "object" &&
          !Array.isArray(profile.agent_settings)
            ? (profile.agent_settings as Record<string, unknown>)
            : {};
        const { data: stores, error: storesError } = await supabaseAdmin
          .from("stores")
          .select(
            "id,platform,name,domain,status,access_orders,access_products,access_pages,last_checked_at",
          )
          .eq("user_id", businessId);
        if (storesError) {
          console.error("[telephony-config] intégrations indisponibles", storesError.message);
        }
        const integrations = (stores ?? []).map((store) => ({
          platform: store.platform,
          name: store.name,
          domain: store.domain,
          status: store.status,
          resources: {
            orders: store.access_orders,
            products: store.access_products,
            pages: store.access_pages,
          },
          last_checked_at: store.last_checked_at,
        }));

        // Brief métier préchargé pour que le Standard connaisse l'entreprise
        // avant la première question. On limite volontairement le volume :
        // les recherches détaillées restent faites à la demande via les tools.
        const pageStoreIds = (stores ?? [])
          .filter((store) => store.status === "connected" && store.access_pages)
          .map((store) => store.id);
        const productStoreIds = (stores ?? [])
          .filter((store) => store.status === "connected" && store.access_products)
          .map((store) => store.id);

        let businessPages: Array<{ title: string; content: string }> = [];
        if (pageStoreIds.length) {
          const { data: pages, error: pagesError } = await supabaseAdmin
            .from("voice_pages")
            .select("title,body,updated_at,source_store_id")
            .eq("business_id", businessId)
            .in("source_store_id", pageStoreIds)
            .order("updated_at", { ascending: false })
            .limit(8);
          if (pagesError) {
            console.error("[telephony-config] contexte pages indisponible", pagesError.message);
          } else {
            businessPages = (pages ?? [])
              .map((page) => ({
                title: compactContextText(page.title, 180),
                content: compactContextText(page.body, 700),
              }))
              .filter((page) => page.title || page.content)
              .slice(0, 6);
          }
        }

        let catalogSummary: { categories: string[]; examples: string[] } | null = null;
        if (productStoreIds.length) {
          const { data: products, error: productsError } = await supabaseAdmin
            .from("voice_products")
            .select("title,category,updated_at,source_store_id")
            .eq("business_id", businessId)
            .in("source_store_id", productStoreIds)
            .order("updated_at", { ascending: false })
            .limit(20);
          if (productsError) {
            console.error("[telephony-config] résumé catalogue indisponible", productsError.message);
          } else {
            const categories = Array.from(
              new Set((products ?? []).map((p) => compactContextText(p.category, 100)).filter(Boolean)),
            ).slice(0, 8);
            const examples = (products ?? [])
              .map((p) => compactContextText(p.title, 160))
              .filter(Boolean)
              .slice(0, 8);
            if (categories.length || examples.length) catalogSummary = { categories, examples };
          }
        }

        const businessContext = {
          pages: businessPages,
          catalog: catalogSummary,
          integrations: integrations
            .filter((integration) => integration.status === "connected")
            .map((integration) => ({
              platform: integration.platform,
              name: compactContextText(integration.name, 120),
              domain: compactContextText(integration.domain, 200),
              resources: integration.resources,
            })),
        };

        const origin = new URL(request.url).origin;
        const rawAfterHoursMusicId = String(agentSettings["afterHoursMusicLibraryId"] ?? "douceur")
          .trim()
          .toLowerCase();
        const afterHoursMusicLibraryId = /^[a-z0-9_-]{1,50}$/.test(rawAfterHoursMusicId)
          ? rawAfterHoursMusicId
          : "douceur";
        const afterHoursMusicEnabled = agentSettings["afterHoursMusicEnabled"] === true;
        const afterHoursMusicVolume = Math.max(
          0,
          Math.min(1, Number(agentSettings["afterHoursMusicVolume"]) || 0.18),
        );
        const afterHoursMusicUrl = afterHoursMusicEnabled
          ? `${origin}/audio/hold/${afterHoursMusicLibraryId}.wav`
          : null;

        const greetingMusicLibraryId =
          String(data.greeting_music_library_id || "douceur").trim() || "douceur";
        const greetingMusicVolumeRaw = Number(data.greeting_music_volume);
        const greetingMusicVolume =
          Number.isFinite(greetingMusicVolumeRaw) && greetingMusicVolumeRaw > 0
            ? Math.max(0.05, Math.min(1, greetingMusicVolumeRaw))
            : 0.18;
        const greetingMusicUrl =
          data.greeting_music_type === "library"
            ? `${origin}/audio/hold/${greetingMusicLibraryId}.wav`
            : null;

        let holdMusicUrl: string | null = null;
        if (data.hold_music_type === "custom" && data.hold_music_path) {
          const { data: signed, error: signError } = await supabaseAdmin.storage
            .from("hold-music")
            .createSignedUrl(data.hold_music_path, 3600);
          if (signError) {
            console.error("[telephony-config] signature musique impossible", signError.message);
          } else {
            holdMusicUrl = signed.signedUrl;
          }
        } else if (data.hold_music_type === "library") {
          holdMusicUrl = `${origin}/audio/hold/${data.hold_music_library_id}.wav`;
        }

        const { data: pronunciationFixes, error: pronunciationError } = await supabaseAdmin
          .from("tts_fixes")
          .select("voice,find,replace,status")
          .in("voice", ["aura-2-agathe-fr", "aura-2-hector-fr"])
          .in("status", ["auto", "validated"])
          .order("created_at", { ascending: false })
          .limit(160);
        if (pronunciationError) {
          console.error("[telephony-config] lexique prononciation indisponible", pronunciationError.message);
        }

        const greetingOn = data.greeting_enabled !== false;
        const holdOn = data.hold_enabled !== false;
        return Response.json({
          ok: true,
          config: {
            company_name: profile?.company_name || "votre entreprise",
            billing: {
              active: usage.active,
              quota_exempt: usage.quotaExempt,
              plan: usage.plan,
              included_minutes: usage.includedMinutes,
              recharge_minutes: usage.rechargeMinutes,
              available_minutes: usage.availableMinutes,
              used_minutes: usage.usedMinutes,
              remaining_minutes: usage.remainingMinutes,
              usage_percent: usage.usagePercent,
              status: usage.status,
              blocked: usage.blocked,
              max_call_seconds: usage.maxCallSeconds,
              period_start: usage.periodStart,
              period_end: usage.periodEnd,
            },
            agent_settings: {
              ...agentSettings,
              integrations,
            },
            business_context: businessContext,
            pronunciation_fixes: pronunciationFixes ?? [],
            greeting_enabled: greetingOn,
            hold_enabled: holdOn,
            greeting_message: greetingOn ? data.greeting_message : "",
            greeting_music: {
              type: greetingOn ? data.greeting_music_type : "none",
              url: greetingMusicUrl,
              volume: greetingMusicVolume,
            },
            voice_gender: data.voice_gender,
            language: data.language,
            speech_rate: Number(data.speech_rate),
            response_delay_seconds: data.response_delay_seconds,
            hold_message: holdOn ? data.hold_message : "",
            hold_mix_mode: data.hold_mix_mode,
            hold_message_repeat_seconds: data.hold_message_repeat_seconds,
            hold_music: {
              type: holdOn ? data.hold_music_type : "none",
              url: holdMusicUrl,
              volume: Number(data.hold_music_volume),
              loop: data.hold_music_loop,
            },
            transfer_number: data.transfer_number,
            answer_mode: data.answer_mode,
            ai_enabled: (data as { ai_enabled?: boolean }).ai_enabled !== false,
            overflow_seconds: data.overflow_seconds,
            fallback_number: data.fallback_number,
            after_hours_message: data.after_hours_message,
            after_hours_music: {
              type: afterHoursMusicEnabled ? "library" : "none",
              url: afterHoursMusicUrl,
              volume: afterHoursMusicVolume,
            },
            voicemail_enabled: data.voicemail_enabled,
            voicemail_max_seconds: data.voicemail_max_seconds,
            voicemail_message: data.voicemail_message,
          },
        });
      },
    },
  },
});
