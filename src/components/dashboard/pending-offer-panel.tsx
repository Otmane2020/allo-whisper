import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CheckCircle2, Clock3, CreditCard, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getMyCustomOffers } from "@/lib/custom-quote.functions";

export function PendingOfferPanel({ module }: { module: "standard" | "prospection" }) {
  const load = useServerFn(getMyCustomOffers);
  const { data, isPending, refetch } = useQuery({
    queryKey: ["my-custom-quote-offers"], queryFn: () => load({}), refetchInterval: 20000,
  });
  const offer = data?.offers?.find(x => x.module === module && ["sent","paid"].includes(x.status));
  if (isPending) return <p className="mt-5 text-sm text-muted-foreground">Chargement de votre proposition…</p>;
  if (!data?.ok) return <p className="mt-5 text-sm text-muted-foreground">Proposition momentanément indisponible.</p>;
  if (!offer) return (
    <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
      <Clock3 className="h-4 w-4" /> Votre offre personnalisée apparaîtra ici après validation par notre équipe.
    </div>
  );

  const amount = (offer.amount_cents / 100).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
  const interval = offer.billing_mode === "month" ? " / mois" : offer.billing_mode === "year" ? " / an" : " (paiement unique)";
  return (
    <div className="mt-6 rounded-2xl border bg-background p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
        {offer.status === "paid" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <CreditCard className="h-5 w-5 text-primary" />}
        {offer.status === "paid" ? "Offre réglée" : "Votre proposition personnalisée"}
      </div>
      <h3 className="mt-3 font-display text-xl font-bold">{offer.title}</h3>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{offer.description}</p>
      <p className="mt-4 text-2xl font-bold tabular-nums">{amount}<span className="text-sm font-normal text-muted-foreground">{interval}</span></p>
      {offer.setup_fee_cents > 0 && <p className="mt-1 text-sm text-muted-foreground">
        + {(offer.setup_fee_cents / 100).toLocaleString("fr-FR",{style:"currency",currency:"EUR"})} de mise en service (une seule fois)
      </p>}
      {offer.included_minutes > 0 && <p className="mt-2 text-sm text-muted-foreground">{offer.included_minutes} min sortantes incluses</p>}
      {offer.unlimited_outgoing && <p className="mt-1 text-sm text-muted-foreground">Appels sortants illimités selon votre proposition</p>}
      {offer.status === "sent" && offer.checkout_url && (
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild size="lg"><a href={offer.checkout_url}>
            Consulter et payer avec Stripe <ArrowUpRight className="ml-2 h-4 w-4" />
          </a></Button>
          <Button variant="outline" onClick={() => void refetch()}><RefreshCcw className="mr-2 h-4 w-4" /> Actualiser</Button>
        </div>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {offer.status === "paid"
          ? "Le paiement est confirmé. Votre espace complet se déverrouille lorsque la mise en service est synchronisée."
          : "Le paiement est traité sur le site sécurisé de Stripe. L'accès opérationnel n'est débloqué qu'après sa confirmation par Stripe."}
      </p>
    </div>
  );
}
