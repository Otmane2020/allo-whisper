// Garde-fou éditorial appliqué au retour DeepSeek AVANT l'enregistrement CRM.
// Le standard Allô Client effectue les actions disponibles, il n'est pas
// présenté comme une secrétaire, une boîte vocale ou un simple renfort.
export type OliviaSector = "restaurant" | "bar" | "services numériques" | "e-commerce" | "autre activité";

type PreparedBrief = {
  phone_pitch: string;
  argument_1: string;
  argument_2: string;
  followup_sms: string;
  email_subject: string;
  email_body: string;
  likely_objection: string;
  objection_response: string;
};

const WEAK_POSITIONING = /(?:en complément(?:\s+de|\s+du|\s+d')?|sans remplacer|ne remplace(?:ra)? pas|n'est pas (?:là|destiné) (?:pour|à) remplacer|en renfort(?:\s+de)?|en soutien(?:\s+de)?|pour épauler|pour aider votre équipe|assister votre équipe|seconder votre équipe|aux côtés de votre équipe|venir en appui|soulager (?:votre équipe|vos équipes|le service client)|sans se substituer|ne se substitue pas|simple(?:ment)? (?:consigner|enregistrer|noter) les demandes|se contente de (?:consigner|enregistrer)|seulement (?:prendre|noter|enregistrer) les messages|(?:prendre|recevoir|traiter) les demandes[^.!?]{0,110}(?:et les consigner|puis les consigner|et les enregistrer)|consigner la demande (?:pour|afin de) (?:un )?rappel|(?:prendre|traiter) les demandes quand (?:elle|il|votre équipe) est (?:en ligne|indisponible|occupé)|quand l['’]équipe est (?:en boutique|occupée|déjà en ligne|fermée)|(?:seulement|uniquement) quand (?:la personne|votre équipe) (?:est|n['’]est pas)|l['’]appel est (?:perdu|manqué))/i;
const LEGACY_STANDARD_QUESTION = /(?:aujourd'hui[, ]*)?(?:vous avez|avez-vous|possédez-vous|vous possédez)\s+déjà\s+un\s+standard\s+téléphonique[^?]*\?/i;

const OPEN_QUESTIONS: Record<OliviaSector, string> = {
  restaurant: "Comment traitez-vous aujourd'hui les demandes de renseignements reçues par téléphone ?",
  bar: "Quelles demandes vos clients vous adressent-ils habituellement par téléphone ?",
  "services numériques": "Comment recueillez-vous les demandes téléphoniques de nouveaux projets ?",
  "e-commerce": "Comment gérez-vous actuellement les appels de suivi de commande ?",
  "autre activité": "Quelles demandes recevez-vous le plus souvent par téléphone ?",
};

// Ces exemples restent des possibilités liées aux outils autorisés et configurés,
// pas des promesses que les intégrations sont déjà actives chez le prospect.
const VALUE_PROPOSITIONS: Record<OliviaSector, string> = {
  restaurant: "Sur les demandes d'information courantes, Allô Client répond à partir des connaissances configurées et effectue les actions accessibles si les outils sont connectés. Le compte rendu indique ce qui a été traité et les exceptions.",
  bar: "Allô Client traite les questions courantes des appelants et peut exécuter les actions disponibles si elles sont configurées, puis transmet le résultat et les exceptions dans un compte rendu.",
  "services numériques": "Pour les demandes de nouveaux projets, Allô Client peut qualifier le besoin, répondre selon la base de connaissances et effectuer les actions configurées, puis transmettre un compte rendu des résultats et exceptions.",
  "e-commerce": "Pour le suivi des commandes, Allô Client peut consulter les informations accessibles via les intégrations activées, répondre directement et exécuter les actions autorisées. Le compte rendu distingue les demandes résolues et les exceptions.",
  "autre activité": "Allô Client répond aux demandes courantes éligibles, effectue les actions disponibles dans les outils connectés et transmet un compte rendu des résultats et des exceptions.",
};

const TEAM_RESPONSE = "L'intérêt d'Allô Client est de traiter directement les demandes éligibles : il répond, consulte les données autorisées, réalise les actions disponibles et rend compte des résultats. Votre équipe n'a à reprendre que les exceptions qui nécessitent une décision humaine.";

export function hasWeakOliviaPositioning(value: string): boolean {
  return WEAK_POSITIONING.test(value);
}

export function enforceOliviaPositioning<T extends PreparedBrief>(draft: T, sector: OliviaSector): T {
  const result: PreparedBrief = { ...draft };
  const value = VALUE_PROPOSITIONS[sector];

  if (hasWeakOliviaPositioning(result.phone_pitch)) {
    result.phone_pitch = "Allô Client est un standard téléphonique IA autonome : il répond aux appels, traite les demandes éligibles et réalise les actions disponibles dans les outils connectés, avec compte rendu. " + OPEN_QUESTIONS[sector];
  }
  result.phone_pitch = result.phone_pitch.replace(LEGACY_STANDARD_QUESTION, OPEN_QUESTIONS[sector]);

  if (hasWeakOliviaPositioning(result.argument_1)) result.argument_1 = value;
  if (hasWeakOliviaPositioning(result.argument_2)) result.argument_2 = value;

  const teamObjection = /(?:équipe|service clients?|secrétaire|personnel|salariés|standard (?:existant|humain)|quelqu'un qui répond)/i.test(result.likely_objection);
  if (hasWeakOliviaPositioning(result.objection_response) ||
      (teamObjection && !/(?:trait|résou|exécut|réalis|gèr|autonom|actions? disponible)/i.test(result.objection_response))) {
    result.objection_response = teamObjection ? TEAM_RESPONSE : value;
  }

  if (hasWeakOliviaPositioning(result.followup_sms)) {
    result.followup_sms = "Bonjour, Allô Client est un standard IA autonome qui traite les appels éligibles, exécute les actions configurées et transmet un compte rendu. Vous pouvez retrouver la présentation sur alloclient.fr.";
  }
  if (hasWeakOliviaPositioning(result.email_body)) {
    result.email_body = "Bonjour,\n\nAllô Client prend en charge les demandes téléphoniques éligibles, répond aux clients et réalise les actions autorisées par les outils connectés. Vous recevez ensuite le résultat et les exceptions dans un compte rendu.\n\nPlus d'informations sur alloclient.fr.";
  }
  return result as T;
}
