import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSuperAdmin } from "@/integrations/supabase/superadmin-middleware";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const moduleSchema = z.enum(["standard", "prospection"]);
const formSchema = z.object({
  module: moduleSchema,
  userId: z.string().uuid(),
  title: z.string().trim().min(4).max(140),
  description: z.string().trim().min(5).max(2000),
  billingMode: z.enum(["month", "year", "one_time"]),
  amountCents: z.number().int().min(50).max(10_000_000),
  setupFeeCents: z.number().int().min(0).max(10_000_000),
  includedMinutes: z.number().int().min(0).max(100_000),
  unlimitedOutgoing: z.boolean(),
});
export type CustomOffer = {
  id: string; user_id: string; module: "standard" | "prospection";
  title: string; description: string; billing_mode: "month" | "year" | "one_time";
  amount_cents: number; setup_fee_cents: number; included_minutes: number;
  unlimited_outgoing: boolean; status: string; checkout_url: string | null;
  notified_at: string | null; paid_at: string | null; expires_at: string | null;
  created_at: string;
};

function escapeHtml(value: string) {
  const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, c => map[c] || c);
}

function quoteTable(module: "standard" | "prospection") {
  return module === "standard" ? "onboarding_quote_requests" : "prospection_quote_requests";
}
function quoteUserColumn(module: "standard" | "prospection") {
  return module === "standard" ? "business_id" : "user_id";
}

export const listCustomQuoteOffers = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("custom_quote_offers")
      .select("id,user_id,module,title,description,billing_mode,amount_cents,setup_fee_cents,included_minutes,unlimited_outgoing,status,checkout_url,notified_at,paid_at,expires_at,created_at")
      .order("created_at", { ascending: false }).limit(300);
    return { ok: !error, offers: (data ?? []) as CustomOffer[] };
  });

export const getMyCustomOffers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("custom_quote_offers")
      .select("id,module,title,description,billing_mode,amount_cents,setup_fee_cents,included_minutes,unlimited_outgoing,status,checkout_url,paid_at,expires_at,created_at")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(20);
    return { ok: !error, offers: (data ?? []) as CustomOffer[] };
  });

export const createCustomQuoteCheckout = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => formSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const table = quoteTable(data.module);
    const col = quoteUserColumn(data.module);
    const { data: request, error: requestError } = await db.from(table)
      .select("status,contact_email,company_name").eq(col, data.userId).maybeSingle();
    if (requestError || !request) return { ok: false as const, message: "Demande introuvable.", url: "" };
    if (request.status !== "approved") return {
      ok: false as const, message: "Validez d'abord le devis dans Superadmin (statut « Approuvé »).", url: "",
    };
    if (data.billingMode === "one_time" && data.setupFeeCents > 0) {
      // En paiement unique, les frais additionnels seraient ambigus ; les inclure dans le montant total.
      return { ok: false as const, message: "Pour un paiement unique, incluez les frais dans le montant de l'offre.", url: "" };
    }

    // Éviter de vendre un deuxième abonnement à un client déjà sous contrat actif.
    const activeStatuses = ["active", "trialing", "past_due"];
    if (data.module === "standard") {
      const { data: sub, error: subError } = await db.from("subscriptions").select("status")
        .eq("user_id", data.userId).maybeSingle();
      if (subError) return { ok: false as const, message: "Impossible de vérifier le contrat existant.", url: "" };
      if (activeStatuses.includes(sub?.status)) return {
        ok: false as const, message: "Un abonnement Standard existe déjà : ne créez pas un second Checkout.", url: "",
      };
    } else {
      const { data: workspace, error: workspaceError } = await db.from("prospection_workspaces")
        .select("id").eq("owner_id", data.userId).maybeSingle();
      if (workspaceError || !workspace) return {
        ok: false as const, message: "Espace Prospection introuvable.", url: "",
      };
      const { data: sub, error: subError } = await db.from("prospection_subscriptions")
        .select("status").eq("workspace_id", workspace.id).maybeSingle();
      if (subError) return { ok: false as const, message: "Impossible de vérifier le contrat Prospection.", url: "" };
      if (activeStatuses.includes(sub?.status)) return {
        ok: false as const, message: "Un contrat Prospection est déjà actif.", url: "",
      };
    }
    const { data: openOffers, error: pendingError } = await db.from("custom_quote_offers")
      .select("id").eq("user_id", data.userId).eq("module", data.module).eq("status", "sent").limit(1);
    if (pendingError) return { ok: false as const, message: "Impossible de vérifier les offres ouvertes.", url: "" };
    if (openOffers?.length) return {
      ok: false as const, message: "Une offre est déjà en attente. Annulez-la avant d'en créer une nouvelle.", url: "",
    };

    const { data: offer, error: insertError } = await db.from("custom_quote_offers").insert({
      user_id: data.userId, module: data.module,
      title: data.title, description: data.description,
      billing_mode: data.billingMode, amount_cents: data.amountCents,
      setup_fee_cents: data.setupFeeCents, included_minutes: data.includedMinutes,
      unlimited_outgoing: data.unlimitedOutgoing, status: "draft",
    }).select("id").single();
    if (insertError || !offer) return { ok: false as const, message: "Impossible d'enregistrer l'offre.", url: "" };

    try {
      const stripe = await import("@/lib/stripe.server");
      if (!stripe.isStripeConfigured()) throw new stripe.StripeNotConfiguredError("STRIPE_SECRET_KEY");
      const recurring = data.billingMode !== "one_time";
      const rawOrigin = process.env["APP_URL"]?.trim() || "https://allo-whisper.lovable.app";
      const origin = new URL(rawOrigin).origin;
      const returnPath = data.module === "standard" ? "/dashboard/abonnement" : "/prospection";
      const params: Record<string, string | number | boolean> = {
        mode: recurring ? "subscription" : "payment",
        locale: "fr",
        customer_email: request.contact_email,
        client_reference_id: data.userId,
        success_url: origin + returnPath + "?checkout=success",
        cancel_url: origin + returnPath + "?checkout=cancelled",
        "line_items[0][price_data][currency]": "eur",
        "line_items[0][price_data][unit_amount]": data.amountCents,
        "line_items[0][price_data][product_data][name]": data.title,
        "line_items[0][price_data][product_data][description]": data.description,
        "line_items[0][quantity]": 1,
        "metadata[kind]": "custom_quote",
        "metadata[offer_id]": offer.id,
        "metadata[user_id]": data.userId,
        "metadata[alloclient_module]": data.module,
      };
      if (recurring) {
        params["line_items[0][price_data][recurring][interval]"] = data.billingMode;
        params["subscription_data[metadata][user_id]"] = data.userId;
        params["subscription_data[metadata][plan]"] = "custom_quote";
        params["subscription_data[metadata][billing]"] = data.billingMode === "month" ? "monthly" : "yearly";
        params["subscription_data[metadata][custom_offer_id]"] = offer.id;
        params["subscription_data[metadata][alloclient_module]"] = data.module;
        params["payment_method_collection"] = "always";
        if (data.setupFeeCents > 0) {
          params["line_items[1][price_data][currency]"] = "eur";
          params["line_items[1][price_data][unit_amount]"] = data.setupFeeCents;
          params["line_items[1][price_data][product_data][name]"] = "Mise en service — " + data.title;
          params["line_items[1][quantity]"] = 1;
        }
      } else {
        params["customer_creation"] = "always";
      }
      const session = await stripe.stripeRequest<import("@/lib/stripe.server").StripeCheckoutSession>("/checkout/sessions", {
        method: "POST", idempotencyKey: "allo-custom-quote-" + offer.id, params,
      });
      if (!session.id || !session.url || !/^https:\/\/checkout\.stripe\.com\//.test(session.url)) {
        throw new Error("stripe_checkout_url_unavailable");
      }
      const { error: updateError } = await db.from("custom_quote_offers").update({
        status: "sent", stripe_checkout_session_id: session.id,
        checkout_url: session.url,
        expires_at: null, updated_at: new Date().toISOString(),
      }).eq("id", offer.id).eq("status", "draft");
      if (updateError) throw new Error("custom_quote_checkout_storage_failed");
      const { error: statusError } = await db.from(table).update({
        status: "quoted", updated_at: new Date().toISOString(),
      }).eq(col, data.userId).eq("status", "approved");
      if (statusError) throw new Error("custom_quote_status_storage_failed");

      // L'email est facultatif pour la création du Checkout, mais jamais marqué comme envoyé en cas d'erreur.
      const { sendEmail } = await import("@/lib/email.server");
      const cycle = data.billingMode === "month" ? "par mois" : data.billingMode === "year" ? "par an" : "paiement unique";
      const price = (data.amountCents / 100).toLocaleString("fr-FR",{ style: "currency", currency: "EUR" });
      const setupText = data.setupFeeCents > 0 ? "<p>Mise en service : " + (data.setupFeeCents / 100).toLocaleString("fr-FR",{style:"currency",currency:"EUR"}) + " (une fois).</p>" : "";
      const messageHtml = "<h2>Votre proposition personnalisée AlloClient</h2>" +
        "<p>Bonjour,</p><p>Notre équipe a étudié votre demande pour " + escapeHtml(request.company_name) + ".</p>" +
        "<p><strong>" + escapeHtml(data.title) + "</strong></p><p>" + escapeHtml(data.description).replace(/\n/g,"<br>") + "</p>" +
        "<p>Offre : <strong>" + price + " " + cycle + "</strong></p>" + setupText +
        "<p><a href=\"" + escapeHtml(session.url) + "\">Consulter et régler votre offre sur Stripe</a></p>" +
        "<p>Votre espace opérationnel sera activé après confirmation du paiement.</p>";
      let emailed = false;
      try {
        const delivered = await sendEmail({
          to: request.contact_email, subject: "Votre offre AlloClient — " + data.title,
          html: messageHtml, label: "custom-stripe-offer",
          idempotencyKey: "allo-custom-offer-email-" + offer.id,
        });
        emailed = delivered.ok;
        if (emailed) await db.from("custom_quote_offers")
          .update({ notified_at: new Date().toISOString() }).eq("id", offer.id);
      } catch {
        emailed = false;
      }
      return {
        ok: true as const, url: session.url, emailed,
        message: emailed ? "Offre Stripe créée et envoyée au client." :
          "Offre Stripe créée. Email non confirmé : partagez le lien manuellement.",
      };
    } catch (error) {
      console.error("[custom-quote] checkout creation failed", error instanceof Error ? error.name : "unknown");
      return { ok: false as const, url: "", message: "Création Stripe impossible. Vérifiez la configuration et réessayez." };
    }
  });

export const cancelCustomQuoteOffer = createServerFn({ method: "POST" })
  .middleware([requireSuperAdmin])
  .inputValidator((input: unknown) => z.object({ offerId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: offer, error } = await db.from("custom_quote_offers").select("*")
      .eq("id", data.offerId).eq("status", "sent").maybeSingle();
    if (error || !offer) return { ok: false as const, message: "Offre introuvable ou déjà réglée." };
    try {
      const { stripeRequest } = await import("@/lib/stripe.server");
      const endpoint = "/checkout/sessions/" + encodeURIComponent(offer.stripe_checkout_session_id);
      const session = await stripeRequest<import("@/lib/stripe.server").StripeCheckoutSession>(endpoint);
      if (session.status === "complete") return {
        ok: false as const, message: "Checkout déjà terminé : actualisez le dossier pour vérifier le paiement.",
      };
      if (session.status === "open") {
        await stripeRequest(endpoint + "/expire", { method: "POST" });
      }
    } catch {
      return { ok: false as const, message: "Impossible d'expirer le lien Stripe. Aucune annulation effectuée." };
    }
    const { error: saveError } = await db.from("custom_quote_offers").update({
      status: "cancelled", checkout_url: null, updated_at: new Date().toISOString(),
    }).eq("id", offer.id).eq("status", "sent");
    if (saveError) return { ok: false as const, message: "Annulation impossible en base." };
    const { error: statusError } = await db.from(quoteTable(offer.module)).update({
      status: "approved", updated_at: new Date().toISOString(),
    }).eq(quoteUserColumn(offer.module), offer.user_id).eq("status", "quoted");
    if (statusError) return { ok: false as const, message: "Lien annulé, actualisez le statut de la demande." };
    return { ok: true as const, message: "Offre annulée. Vous pouvez créer une nouvelle proposition." };
  });
