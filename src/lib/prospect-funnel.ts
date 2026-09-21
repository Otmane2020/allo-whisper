export const FUNNEL_STAGES = [
  "a_appeler",
  "contacte",
  "lien_envoye",
  "test_fait",
  "demo_planifiee",
  "essai",
  "client",
  "pas_interesse",
  "plus_tard",
] as const;
export const PROSPECT_INTENTS = [
  "achat",
  "information",
  "reclamation",
  "curiosite",
  "demo",
  "rappel",
] as const;
export const PROSPECT_EVENTS = [
  "appel_decroche",
  "appel_non_decroche",
  "sms_envoye",
  "email_envoye",
  "lien_test_envoye",
  "test_fait",
  "demo_planifiee",
  "essai_demarre",
  "signature",
  "objection",
  "refus",
  "relance_faite",
] as const;
export type FunnelStage = (typeof FUNNEL_STAGES)[number];
export type ProspectIntent = (typeof PROSPECT_INTENTS)[number];
export type ProspectEvent = (typeof PROSPECT_EVENTS)[number];
export const STAGE_BY_EVENT: Partial<Record<ProspectEvent, FunnelStage>> = {
  appel_decroche: "contacte",
  lien_test_envoye: "lien_envoye",
  test_fait: "test_fait",
  demo_planifiee: "demo_planifiee",
  essai_demarre: "essai",
  signature: "client",
  refus: "pas_interesse",
};
export const FOLLOWUPS = [0, 1, 3, 7, 14] as const;
export function nextFollowup(step: number, from = new Date()) {
  const next = FOLLOWUPS[step + 1];
  if (next === undefined) return null;
  const current = FOLLOWUPS[step] ?? 0;
  const date = new Date(from);
  date.setDate(date.getDate() + next - current);
  return date.toISOString().slice(0, 10);
}
