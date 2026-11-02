import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, CheckCircle2, ClipboardList, CreditCard, Gauge, Loader2, PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSubscriptionStatus, getUsageStatus, createCustomerPortalSession } from "@/lib/billing.functions";
import { getMyOnboardingQuote } from "@/lib/quote.functions";

export const Route = createFileRoute("/dashboard/abonnement")({
  // Préserve la compatibilité des liens déjà envoyés avant le passage aux devis.
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["plan"] === "string" ? { plan: search["plan"] } : {}),
    ...(typeof search["billing"] === "string" ? { billing: search["billing"] } : {}),
  }),
  head: () => ({ meta: [{ title: "Offre et devis — AlloClient" }] }),
  component: SubscriptionPage,
});

const statusLabels: Record<string, string> = {
  active: "Actif", trialing: "En essai", past_due: "Paiement en retard",
  canceled: "Résilié", unpaid: "Impayé", incomplete: "En attente", incomplete_expired: "Expiré",
};
const quoteLabels: Record<string, string> = {
  new: "Demande reçue", reviewing: "En cours d'étude", quoted: "Devis préparé",
  accepted: "Devis accepté", closed: "Dossier clôturé",
};

function SubscriptionPage() {
  const getSubscription = useServerFn(getSubscriptionStatus);
  const getUsage = useServerFn(getUsageStatus);
  const getQuote = useServerFn(getMyOnboardingQuote);
  const openPortal = useServerFn(createCustomerPortalSession);
  const subscription = useQuery({ queryKey: ["subscription-status"], queryFn: () => getSubscription({}) });
  const usage = useQuery({ queryKey: ["billing-usage"], queryFn: () => getUsage({}) });
  const quotation = useQuery({ queryKey: ["my-onboarding-quote"], queryFn: () => getQuote({}) });

  async function manageExistingBilling() {
    try {
      const result = await openPortal({});
      if (result.ok) window.location.assign(result.url);
      else toast.error(result.message);
    } catch { toast.error("Le portail de gestion de votre abonnement est indisponible."); }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <Badge variant="secondary">Proposition personnalisée</Badge>
        <h1 className="mt-4 font-display text-3xl font-bold">Votre offre AlloClient</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          L'activation d'AlloClient fait désormais l'objet d'un devis adapté à votre volume d'appels et à vos besoins.
          Aucun tarif public ni paiement automatique lors de la demande.
        </p>
      </header>
      {subscription.isPending ? <div className="flex gap-2 rounded-2xl border bg-card p-5 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</div>
        : subscription.isError ? <div className="flex items-center gap-2 rounded-2xl border bg-card p-5 text-sm text-destructive"><AlertCircle className="h-4 w-4" /> Impossible de lire l'état de votre abonnement.</div>
        : subscription.data?.active ? (
          <section className="rounded-3xl border bg-card p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold">Abonnement existant</h2></div>
              <Badge variant="secondary">{statusLabels[subscription.data.status || ""] || subscription.data.status}</Badge>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">Votre abonnement actif et ses conditions contractuelles sont conservés. Vous pouvez continuer à gérer vos factures et votre moyen de paiement depuis votre espace de facturation sécurisé.</p>
            <Button variant="outline" className="mt-5" onClick={() => void manageExistingBilling()}><CreditCard className="mr-2 h-4 w-4" /> Gérer mes factures et mon abonnement</Button>
          </section>
        ) : null}
      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold">Demande de devis</h2></div>
        {quotation.isPending ? <p className="mt-4 text-sm text-muted-foreground">Chargement de votre demande…</p>
          : quotation.data?.quote ? (
            <div className="mt-5 space-y-3">
              <Badge variant="secondary">{quoteLabels[quotation.data.quote.status] || quotation.data.quote.status}</Badge>
              <p className="text-sm font-semibold">{quotation.data.quote.company_name}</p>
              <p className="text-sm text-muted-foreground">Notre équipe revient vers vous sur {quotation.data.quote.contact_email} pour présenter une proposition adaptée.</p>
              <Button asChild variant="outline" className="mt-2"><Link to="/onboarding">Voir ou modifier ma demande <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            </div>
          ) : (
            <div className="mt-4">
              <p className="max-w-xl text-sm text-muted-foreground">Parlez-nous de votre activité et des services à automatiser : réception, transfert, prise de rendez-vous et intégrations.</p>
              <Button asChild className="mt-5"><Link to="/onboarding">Demander mon devis <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            </div>
          )}
      </section>
      {subscription.data?.active && usage.data ? (
        <section className="rounded-3xl border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-2"><Gauge className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold">Suivi de consommation</h2></div>
          <p className="mt-2 text-sm text-muted-foreground">Ces indicateurs concernent uniquement votre contrat actif.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-secondary/50 p-4"><PhoneCall className="h-4 w-4 text-primary" /><p className="mt-2 text-2xl font-bold">{usage.data.usedMinutes ?? 0}</p><p className="text-xs text-muted-foreground">Minutes utilisées</p></div>
            <div className="rounded-xl bg-secondary/50 p-4"><p className="mt-1 text-2xl font-bold">{usage.data.unlimitedOutgoing ? "Illimité" : usage.data.includedMinutes ?? "—"}</p><p className="text-xs text-muted-foreground">Minutes incluses</p></div>
            <div className="rounded-xl bg-secondary/50 p-4"><p className="mt-1 text-2xl font-bold">{usage.data.unlimitedOutgoing ? "Illimité" : usage.data.remainingMinutes ?? "—"}</p><p className="text-xs text-muted-foreground">Minutes restantes</p></div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
