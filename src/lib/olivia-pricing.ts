/**
 * Tarification commerciale d'AlloClient.
 * Le moteur de prospection ne reçoit jamais les grilles Stripe ni les frais opérateur.
 * Le montant d'appel est indicatif : seul le devis signé fixe les conditions.
 */
export const OLIVIA_MARKETING_FROM_EUR = 9.99;

export function oliviaQuotePricing() {
  return {
    mode: "personalized_quote" as const,
    from_monthly_eur: OLIVIA_MARKETING_FROM_EUR,
    final_price_requires_quote: true,
    criteria: ["volume d'appels", "fonctionnalités", "intégrations", "langues", "transferts", "complexité"],
  };
}

const PRICING_MENTION = /\b(?:tarifs?|prix|co[uû]ts?|forfaits?|abonnements?|mensuali(?:té|sation)|frais|installation offerte|ht|ttc)\b|(?:\d[\d\s]*(?:[.,]\d{1,2})?\s*(?:€|euros?|eur\b))|\b\d{1,5}[.,]\d{2}\b/i;

/** Ne transfère pas les anciennes promesses de prix cachées dans les FAQ sauvegardées. */
export function safeOliviaEditorial(value: unknown, maxLength = 2500): string {
  return String(value ?? "")
    .split(/\r?\n|(?<=[.!?])\s+(?=[A-ZÀ-ÿ0-9])/)
    .filter((sentence) => !PRICING_MENTION.test(sentence))
    .join("\n")
    .slice(0, maxLength);
}
