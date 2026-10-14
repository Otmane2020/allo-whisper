import { plans } from "@/lib/demo-data";

/** Une seule source de vérité : exactement les offres rendues par la landing page. */
export function oliviaSalesPlans() {
  return plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    monthly_eur: plan.monthly,
    yearly_eur: plan.yearly,
    setup_eur: plan.setup,
    outgoing_minutes_mobile_fr: plan.outboundMinutes,
    outgoing_description: plan.outgoing,
    recharge_description: plan.recharge,
    recharge_minutes: plan.rechargeMinutes,
    recharge_eur: plan.rechargePrice,
    // La ligne est un prérequis de raccordement, pas un forfait fournisseur à vendre.
    line_connection: "Ligne téléphonique compatible à activer ou à raccorder séparément. Conditions communiquées avant activation.",
  }));
}
