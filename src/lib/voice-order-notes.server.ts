import { createHash } from "node:crypto";

// Une note vocale ne doit jamais être écrite sur la seule base du numéro appelant.
const hashEmail = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
const normalizeReference = (value: unknown) => String(value ?? "").trim().replace(/^#/, "").toLowerCase();
const safeComment = (value: unknown) => String(value ?? "").replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 1000);

type ShopifyGraphql = (store: any, query: string, variables: Record<string, unknown>) => Promise<Record<string, unknown>>;
type VoiceNoteInput = { business_id: string; call_id: string };
type VoiceNoteArgs = { order_number: string; identity_hash: string; note: string; confirmed: boolean };

type Store = {
  id: string; user_id: string; platform: string; status: string;
  domain: string; api_key: string | null; api_secret: string | null; api_version: string;
  access_orders: boolean; access_write: boolean;
};

const denied = (message: string) => ({ success: false, saved: false, message });

async function woocommerceNote(store: Store, reference: string, emailHash: string, note: string) {
  const domain = store.domain.replace(/^https?:\/\//, "").replace(/\/+$/, "").toLowerCase();
  // Pas d'URL interne ou de serveur arbitraire transmis par le modèle.
  if (!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(domain)
      || /(\.local|\.internal|\.localhost|\.test)$/i.test(domain))
    return denied("Le domaine de la boutique n'est pas vérifiable.");
  const auth = Buffer.from(String(store.api_key ?? "") + ":" + String(store.api_secret ?? "")).toString("base64");
  const headers = { Authorization: "Basic " + auth, Accept: "application/json" };
  const base = "https://" + domain + "/wp-json/wc/v3/orders";
  const search = new URLSearchParams({ search: reference, per_page: "20" });
  const lookup = await fetch(base + "?" + search, {
    headers, signal: AbortSignal.timeout(7000),
  });
  if (!lookup.ok) return denied("La lecture sécurisée de la commande WooCommerce est indisponible.");
  const orders = await lookup.json();
  if (!Array.isArray(orders)) return denied("Réponse boutique invalide.");
  const match = orders.find((order: any) =>
    normalizeReference(order.number) === normalizeReference(reference)
    && hashEmail(String(order.billing?.email ?? "")) === emailHash);
  if (!match || !Number.isSafeInteger(Number(match.id))) return denied("Identité ou commande non vérifiée.");
  const saved = await fetch(base + "/" + Number(match.id) + "/notes", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ note, customer_note: false }),
    signal: AbortSignal.timeout(7000),
  });
  if (!saved.ok) return denied("La boutique n'a pas confirmé l'ajout de la note.");
  const result = await saved.json().catch(() => null);
  if (!result?.id || result.customer_note === true) return denied("Confirmation de la note non reçue.");
  return { success: true, saved: true, location: "woocommerce", message: "Note interne ajoutée à la commande WooCommerce." };
}

async function shopifyNote(store: Store, reference: string, emailHash: string, note: string, callId: string, shopifyGraphql: ShopifyGraphql) {
  const search = 'name:"' + reference.replace(/["\\]/g, "") + '"';
  const found = await shopifyGraphql(store, 'query($search: String!) { orders(first: 10, query: $search) { nodes { id name email note } } }', { search });
  const nodes = (found.orders as { nodes?: Array<{ id: string; name: string; email: string | null; note: string | null }> } | undefined)?.nodes ?? [];
  const order = nodes.find((row) => normalizeReference(row.name) === normalizeReference(reference)
    && Boolean(row.email) && hashEmail(String(row.email)) === emailHash);
  if (!order?.id?.startsWith("gid://shopify/Order/")) return denied("Identité ou commande non vérifiée sur Shopify.");

  const marker = "[AlloClient-" + createHash("sha256").update(callId + ":" + reference + ":" + note).digest("hex").slice(0, 12) + "]";
  const entry = marker + " " + note;
  const prior = String(order.note ?? "");
  if (prior.includes(marker)) {
    return { success: true, saved: true, duplicate: true, location: "shopify", message: "Cette note était déjà enregistrée sur Shopify." };
  }
  if (prior.length + entry.length > 45000) return denied("Le champ note Shopify est trop long ; transmettez la demande à un conseiller.");
  const next = prior ? prior + "\n" + entry : entry;
  const mutation = await shopifyGraphql(store,
    'mutation($input: OrderInput!) { orderUpdate(input: $input) { order { id note } userErrors { message } } }',
    { input: { id: order.id, note: next } });
  const result = mutation.orderUpdate as { order?: { id: string; note: string | null }; userErrors?: Array<{ message: string }> } | undefined;
  if (result?.userErrors?.length || result?.order?.id !== order.id || !String(result?.order?.note ?? "").includes(marker))
    return denied("Shopify n'a pas confirmé l'enregistrement de la note.");
  return { success: true, saved: true, location: "shopify", message: "Note interne ajoutée à la commande Shopify." };
}

export async function appendVerifiedVoiceOrderNote(db: any, input: VoiceNoteInput, args: VoiceNoteArgs, shopifyGraphql: ShopifyGraphql) {
  if (args.confirmed !== true) return denied("Demandez l'accord explicite de l'appelant avant toute écriture.");
  const note = safeComment(args.note);
  const reference = String(args.order_number ?? "").trim();
  if (!note || !/^[a-z0-9#_\- ]{1,100}$/i.test(reference) || !/^[a-f0-9]{64}$/.test(args.identity_hash ?? ""))
    return denied("Note, référence ou identité invalide.");

  const { data: call, error: callError } = await db.from("calls")
    .select("call_sid").eq("call_sid", input.call_id).eq("business_id", input.business_id).maybeSingle();
  if (callError || !call) return denied("Appel non reconnu pour cette entreprise.");

  const references = Array.from(new Set([reference, "#" + reference.replace(/^#/, "")]));
  const { data: orders, error: orderError } = await db.from("voice_orders")
    .select("reference,source_store_id")
    .eq("business_id", input.business_id)
    .eq("identity_hash", args.identity_hash)
    .in("reference", references)
    .limit(2);
  if (orderError || !orders?.length || orders.length !== 1 || !orders[0].source_store_id)
    return denied("Commande introuvable ou non reliée à une boutique autorisée.");

  const { data: store, error: storeError } = await db.from("stores")
    .select("id,user_id,platform,status,domain,api_key,api_secret,api_version,access_orders,access_write")
    .eq("id", orders[0].source_store_id)
    .eq("user_id", input.business_id)
    .eq("status", "connected")
    .eq("access_orders", true)
    .eq("access_write", true)
    .maybeSingle();
  if (storeError || !store) return denied("L'écriture sur la boutique n'est pas autorisée ou disponible.");

  try {
    if (store.platform === "shopify")
      return await shopifyNote(store as Store, orders[0].reference, args.identity_hash, note, input.call_id, shopifyGraphql);
    if (store.platform === "woocommerce")
      return await woocommerceNote(store as Store, orders[0].reference, args.identity_hash, note);
    return denied("Cette plateforme ne permet pas encore l'ajout sécurisé de notes par le standard.");
  } catch {
    return denied("La boutique n'a pas confirmé la note. Proposez un transfert ou une demande de rappel.");
  }
}
