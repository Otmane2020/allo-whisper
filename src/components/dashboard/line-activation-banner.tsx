import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, CheckCircle2, PhoneCall } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getLineActivationState } from "@/lib/telephony.functions";

export function LineActivationBanner() {
  const fetchState = useServerFn(getLineActivationState);
  const state = useQuery({
    queryKey: ["line-activation-state"],
    queryFn: () => fetchState(),
    staleTime: 15000,
    refetchInterval: 30000,
  });

  if (state.isPending || !state.data || state.data.lineReady) return null;

  const data = state.data;
  const hasRequest =
    data.provisioningStatus === "requested" ||
    data.provisioningStatus === "provisioning" ||
    data.provisioningStatus === "action_required";

  const title = !data.subscriptionEligible
    ? "Étape 1 sur 2 · Choisissez et payez votre forfait"
    : hasRequest
      ? data.provisioningStatus === "action_required"
        ? "Étape 2 sur 2 · Votre ligne nécessite une action"
        : "Étape 2 sur 2 · Votre ligne est en cours d'activation"
      : "Étape 2 sur 2 · Choisissez et activez votre ligne";

  const description = !data.subscriptionEligible
    ? "Aucune ligne n'est commandée avant le paiement. Vous pouvez continuer à configurer votre agent en mode découverte."
    : hasRequest
      ? "Votre demande a bien été enregistrée. Les tests téléphoniques seront disponibles dès que la ligne sera prête."
      : "Choisissez un nouveau numéro français ou gardez votre numéro actuel et indiquez comment les appels doivent être raccordés.";

  return (
    <div className="border-b border-primary/15 bg-primary/5">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-background text-primary shadow-sm">
            {hasRequest ? <CheckCircle2 className="h-4 w-4" /> : <PhoneCall className="h-4 w-4" />}
          </span>
          <div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="mt-0.5 max-w-3xl text-xs leading-5 text-muted-foreground">
              {description}
            </p>
          </div>
        </div>
        {!data.subscriptionEligible ? (
          <Button asChild size="sm" className="shrink-0">
            <Link to="/dashboard/abonnement">
              Choisir et payer mon forfait
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        ) : (
          <Button asChild size="sm" variant={hasRequest ? "outline" : "default"} className="shrink-0">
            <a href="/dashboard/telephone?activation=1">
              {hasRequest ? "Voir ma demande" : "Activer ma ligne"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
