// Validation indépendante des profils utilisés par la prospection vocale.
// Aucun appel sortant froid ne doit continuer avec une fiche absente ou étrangère.
export function isValidColdProspectContext(prospectId, brief) {
  return typeof prospectId === "string"
    && /^[0-9a-fA-F-]{36}$/.test(prospectId)
    && brief !== null
    && typeof brief === "object"
    && brief.id === prospectId
    && typeof brief.companyName === "string"
    && brief.companyName.trim().length > 0;
}
