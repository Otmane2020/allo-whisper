const string = (description) => ({ type: "string", ...(description ? { description } : {}) });
const tool = (name, description, properties = {}, required = [], options = {}) => ({
  name,
  description,
  parameters: { type: "object", properties, required },
  ...options,
});

const DEFINITIONS = {
  search_pages: tool("search_pages", "Recherche les informations réelles des pages de l'entreprise.", { query: string() }, ["query"]),
  search_catalog: tool("search_catalog", "Recherche au maximum cinq produits réels du catalogue.", { query: string() }, ["query"]),
  get_product: tool("get_product", "Lit la fiche réelle d'un produit.", { product_id: string() }, ["product_id"]),
  check_stock: tool("check_stock", "Vérifie le stock connu. null signifie inconnu.", { product_id: string() }, ["product_id"]),
  get_order_status: tool("get_order_status", "Consulte une commande après vérification de l'identité. Pour les commandes synchronisées, utilise l'e-mail utilisé lors de la commande. La référence est un identifiant littéral, jamais une date.", { order_number: string("Référence exacte confirmée par l'appelant, sans conversion en date."), identity: string("E-mail utilisé lors de la commande, confirmé par l'appelant.") }, ["order_number", "identity"]),
  add_order_note: tool("add_order_note", "Ajoute une note INTERNE dans la commande de la boutique connectée, uniquement sur demande explicite et après accord oral. Exige référence + e-mail vérifiés. Si écriture désactivée, plateforme incompatible ou retour non confirmé, ne prétends jamais que la note est enregistrée.", {
    order_number: string("Référence exacte de la commande, confirmée par l'appelant."),
    identity: string("E-mail de la commande, fourni par l'appelant pour vérification."),
    note: string("Texte interne exact dicté et confirmé par l'appelant. Pas de promesse d'action."),
    confirmed: { type: "boolean", description: "true UNIQUEMENT après confirmation explicite du texte et de la commande par le client." },
  }, ["order_number", "identity", "note", "confirmed"], { defer_until_eot: true }),
  find_recent_orders: tool("find_recent_orders", "Retrouve au maximum trois commandes récentes après vérification par l'e-mail utilisé lors de la commande. À utiliser quand l'appelant n'a pas sa référence.", { identity: string("E-mail utilisé lors de la commande, confirmé par l'appelant.") }, ["identity"]),
  create_callback_request: tool("create_callback_request", "Enregistre une demande de rappel client sans garantir d'horaire. Le numéro de l'appelant est injecté automatiquement par le gateway lorsqu'il est disponible ; ne demander un autre numéro que si nécessaire.", { name: string(), phone: string("Numéro alternatif uniquement si nécessaire ; sinon le gateway utilise le numéro de l'appelant."), reason: string() }, ["name", "reason"], { defer_until_eot: true }),
  create_customer_appointment: tool("create_customer_appointment", "Enregistre une demande de rendez-vous dans l'agenda de l'entreprise cliente. Le numéro de l'appelant est injecté automatiquement par le gateway lorsqu'il est disponible.", { name: string(), phone: string("Numéro alternatif uniquement si nécessaire ; sinon le gateway utilise le numéro de l'appelant."), email: string(), preferred_date: string(), reason: string() }, ["name", "preferred_date", "reason"], { defer_until_eot: true }),
  transfer_to_human: tool("transfer_to_human", "Transfère vers un conseiller humain configuré.", { number: string("Numéro configuré, ou omettre pour le conseiller par défaut.") }, [], { defer_until_eot: true }),
  get_sales_calendar_availability: tool("get_sales_calendar_availability", "Retourne les vrais créneaux libres avec Ben. Demande une seule fois quand le prospect est disponible. Appelle avec preferred_date s'il donne une préférence précise. Appelle SANS preferred_date s'il répond qu'il est flexible ou dit « allez-y », « proposez-moi », « comme vous voulez », « peu importe », ou demande les prochaines disponibilités.", { preferred_date: string("Date/heure souhaitée en ISO 8601 avec décalage uniquement quand le prospect a donné une préférence précise.") }, [], { defer_until_eot: true }),
  request_sales_demo: tool("request_sales_demo", "Enregistre le créneau choisi avec Ben. Après accord, fais épeler l'e-mail, relis-le et attends un oui. Si incompris après deux tentatives, utilise email vide pour enregistrer une demande EN ATTENTE sans inventer une confirmation. Le téléphone est injecté automatiquement.", { name: string("Nom connu si possible."), email: string("Adresse confirmée caractère par caractère, ou chaîne vide après deux essais infructueux."), activity: string(), preferred_date: string("Créneau ISO 8601 exact choisi."), need: string("Besoin confirmé."), note: string() }, ["preferred_date"], { defer_until_eot: true }),
  update_prospect_status: tool("update_prospect_status", "Met à jour l'issue réelle du prospect cold.", { outcome: { type: "string", enum: ["appointment_booked", "not_interested", "callback_requested", "other"] } }, ["outcome"], { defer_until_eot: true }),
  add_prospect_note: tool("add_prospect_note", "Ajoute uniquement une information commerciale utile au prospect.", { note: string() }, ["note"], { defer_until_eot: true }),
  schedule_sales_callback: tool("schedule_sales_callback", "Enregistre une demande de rappel commercial à la date comprise.", { callback_at: string("Date et heure ISO 8601."), note: string() }, ["callback_at"], { defer_until_eot: true }),
  mark_do_not_contact: tool("mark_do_not_contact", "Place immédiatement le prospect en opposition au démarchage.", { reason: string() }, [], { defer_until_eot: true }),
  end_call: tool("end_call", "Termine l'appel uniquement si l'appelant dit explicitement au revoir, refuse clairement de continuer, demande de raccrocher, ou après plusieurs relances verbales réellement restées sans réponse. Ne jamais terminer sur une simple pause, une hésitation ou un silence court.", {}, [], { defer_until_eot: true }),
};

export const TOOL_NAMES = {
  public_prospecting: ["get_sales_calendar_availability", "request_sales_demo", "end_call"],
  cold_prospecting: ["get_sales_calendar_availability", "request_sales_demo", "update_prospect_status", "add_prospect_note", "schedule_sales_callback", "mark_do_not_contact", "end_call"],
  standard: ["search_pages", "search_catalog", "get_product", "check_stock", "get_order_status", "find_recent_orders", "add_order_note", "create_callback_request", "create_customer_appointment", "transfer_to_human", "end_call"],
  onboarding_courtesy: ["end_call"],
};

export function toolsForPurpose(purpose = "standard") {
  return (TOOL_NAMES[purpose] ?? TOOL_NAMES.standard).map((name) => structuredClone(DEFINITIONS[name]));
}

export function isToolAllowed(purpose, name) {
  return (TOOL_NAMES[purpose] ?? TOOL_NAMES.standard).includes(name);
}

export const OPENAI_VOICE_TOOLS = Object.values(DEFINITIONS).map((definition) => ({
  type: "function",
  function: structuredClone(definition),
}));

export function openAiToolsForPurpose(purpose = "standard") {
  return toolsForPurpose(purpose).map((definition) => ({ type: "function", function: definition }));
}
