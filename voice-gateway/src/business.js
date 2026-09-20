import { lookupBusiness } from "./alloclient.js";
import { warn } from "./logger.js";

/**
 * Identification de l'entreprise à partir du numéro de la ligne. Tant qu'elle
 * échoue (AlloClient injoignable au démarrage, publication en cours…), elle est
 * retentée au battement suivant : sans cela la passerelle resterait silencieuse
 * jusqu'à un redémarrage manuel du serveur.
 */
export async function resolveBusinessId({ cfg, state, lookup = lookupBusiness, log = warn }) {
  if (state.businessId) return state.businessId;
  try {
    const id = await lookup(cfg, cfg.ovhSipUsername);
    if (id) {
      state.businessId = id;
      return id;
    }
    log(
      "Ce numéro n'est rattaché à aucune entreprise AlloClient (renseignez-le dans Configuration → Téléphonie).",
    );
  } catch (err) {
    log("Identification de l'entreprise impossible, nouvelle tentative au prochain signal", {
      message: err.message,
    });
  }
  return null;
}
