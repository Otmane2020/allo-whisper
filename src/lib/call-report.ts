// Compte rendu factuel d'appel : construit uniquement à partir des événements de la passerelle.
// Aucun modèle génératif ni tâche asynchrone n'est déclenché lors du raccrochage.
export type CallReport = {
  availability: "ready" | "pending" | "partial";
  request: string | null;
  outcome: string;
  actionsDone: string[];
  actionsFailed: string[];
  nextSteps: string[];
  needsAttention: boolean;
};

type ToolEvent = { name?: string; success?: boolean };
export type StoredCallOutcome = {
  request?: string | null;
  reason?: string;
  tools?: ToolEvent[];
  transferred?: boolean;
  callback_created?: boolean;
  appointment_created?: boolean;
  tool_failures?: number;
  answering_machine?: boolean;
  voicemail_message_left?: boolean;
};

type ReportInput = {
  status: string;
  summary: string;
  transcript: { role: string; content: string }[];
  outcome?: StoredCallOutcome | null;
};

const TERMINAL = new Set(["termine", "repondu", "transfere", "messagerie",
  "telephone_eteint", "injoignable", "occupe", "refuse", "sans_reponse", "echec"]);

const TOOL_LABELS: Record<string, string> = {
  create_callback_request: "Demande de rappel enregistrée",
  create_customer_appointment: "Rendez-vous créé",
  search_catalog: "Catalogue consulté",
  get_product: "Fiche produit consultée",
  check_stock: "Stock vérifié",
  get_order_status: "Statut de commande consulté",
  find_recent_orders: "Commandes récentes recherchées",
  add_order_note: "Note interne ajoutée à la commande",
  search_pages: "Informations de l’entreprise consultées",
  lookup_order: "Commande recherchée",
  get_customer_orders: "Commandes client consultées",
  create_support_ticket: "Ticket SAV créé",
  transfer_to_human: "Transfert vers un conseiller",
  search_knowledge: "Base de connaissances consultée",
  get_sales_calendar_availability: "Disponibilités vérifiées",
  request_sales_demo: "Demande de démonstration traitée",
  schedule_sales_callback: "Rappel commercial programmé",
  update_prospect_status: "Statut prospect mis à jour",
  mark_do_not_contact: "Opposition à la prospection enregistrée",
};

const brief = (value: unknown, max = 320) =>
  String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const acknowledgement = /^(?:oui|non|d'accord|ok|okay|bonjour|allo|allô|merci|je vous écoute|oui tout à fait|très bien|c'est parfait|oui c'est parfait)[\s,!.'’]*$/i;

function meaningfulRequest(value: unknown): string | null {
  const s = brief(value);
  if (!s || s.length < 14 || acknowledgement.test(s)) return null;
  if (/^oui[,\s]+(?:c'est parfait|je vous écoute|tout à fait|d'accord)/i.test(s)) return null;
  return s;
}

function actionLabel(name: string): string {
  return TOOL_LABELS[name] ?? "Action « " + brief(name.replace(/_/g, " "), 80) + " »";
}

export function buildCallReport({ status, summary, transcript, outcome }: ReportInput): CallReport {
  if (!TERMINAL.has(status)) {
    return { availability: "pending", request: null, outcome: "Appel en cours.",
      actionsDone: [], actionsFailed: [], nextSteps: [], needsAttention: false };
  }
  if (!outcome) {
    return { availability: "partial", request: null,
      outcome: brief(summary, 600) || "Appel terminé.",
      actionsDone: [], actionsFailed: [],
      nextSteps: ["Le détail des actions n'a pas été enregistré pour cet appel."],
      needsAttention: false };
  }

  const request = meaningfulRequest(outcome.request)
    ?? transcript.filter(m => m.role === "caller")
      .map(m => meaningfulRequest(m.content)).find(Boolean)
    ?? null;

  const tools = Array.isArray(outcome.tools) ? outcome.tools.slice(0, 20) : [];
  const actionsDone = [...new Set(tools.filter(t => t.success === true && t.name)
    .map(t => actionLabel(String(t.name))))];
  const actionsFailed = [...new Set(tools.filter(t => t.success === false && t.name)
    .map(t => actionLabel(String(t.name))))];

  if (outcome.callback_created && !actionsDone.includes("Demande de rappel enregistrée"))
    actionsDone.push("Demande de rappel enregistrée");
  if (outcome.appointment_created && !actionsDone.includes("Rendez-vous créé"))
    actionsDone.push("Rendez-vous créé");
  if (outcome.transferred && !actionsDone.includes("Transfert vers un conseiller"))
    actionsDone.push("Transfert vers un conseiller");

  const nextSteps: string[] = [];
  if (actionsFailed.length || Number(outcome.tool_failures || 0) > 0)
    nextSteps.push("Vérifier les actions en échec et reprendre la demande.");
  if (outcome.callback_created)
    nextSteps.push("Effectuer le rappel demandé.");
  if (outcome.transferred)
    nextSteps.push("Vérifier la prise en charge par le conseiller.");
  if (outcome.answering_machine && !outcome.voicemail_message_left)
    nextSteps.push("Aucun message vocal confirmé : décider si un rappel est nécessaire.");

  const needsAttention = nextSteps.length > 0;
  let result = "Appel terminé : résultat métier non confirmé.";
  if (outcome.answering_machine)
    result = outcome.voicemail_message_left ? "Messagerie : message laissé." : "Messagerie détectée.";
  else if (outcome.transferred)
    result = "Appel transmis à un conseiller.";
  else if (outcome.callback_created)
    result = "Demande de rappel enregistrée.";
  else if (outcome.appointment_created)
    result = "Rendez-vous créé.";
  else if (actionsFailed.length || Number(outcome.tool_failures || 0) > 0)
    result = "Une ou plusieurs actions ont échoué.";
  else if (actionsDone.length > 0)
    result = "Actions confirmées par le standard téléphonique IA.";
  else if (status === "repondu" || status === "termine")
    result = "Conversation terminée ; aucune action métier confirmée.";
  else
    result = brief(summary, 400) || "Appel terminé.";

  return { availability: "ready", request, outcome: result, actionsDone,
    actionsFailed, nextSteps, needsAttention };
}
