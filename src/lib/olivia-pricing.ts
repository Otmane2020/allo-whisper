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
    ovh_optional: {
      plan: plan.ovh.offer,
      monthly_ex_vat_eur: plan.ovh.monthlyExVat,
      monthly_inc_vat_eur: plan.ovh.monthlyIncVat,
      conditions: [plan.ovh.fixedCalling, plan.ovh.mobileCalling].join(" "),
      url: plan.ovh.link,
      billed_separately: true,
    },
  }));
}
