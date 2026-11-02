import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ClipboardList, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/dashboard/paiement")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["session_id"] === "string" ? { session_id: search["session_id"] } : {}),
  }),
  head: () => ({ meta: [{ title: "Devis personnalisé — AlloClient" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: QuoteInsteadOfCheckout,
});

/** Les nouveaux contrats sont établis par devis. Aucun checkout automatique ni montant public. */
function QuoteInsteadOfCheckout() {
  return (
    <section className="mx-auto max-w-2xl px-5 py-16">
      <div className="rounded-3xl border bg-card p-8 shadow-sm sm:p-12">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><ClipboardList className="h-7 w-7" /></div>
        <h1 className="mt-6 font-display text-3xl font-bold">Une proposition adaptée à votre entreprise</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          AlloClient est désormais proposé sur devis. Décrivez votre entreprise, votre volume d'appels
          et les fonctionnalités souhaitées pour recevoir une offre personnalisée.
        </p>
        <div className="mt-6 flex items-center gap-3 rounded-xl bg-secondary/40 p-4 text-sm"><ShieldCheck className="h-5 w-5 shrink-0 text-primary" /> Aucun paiement n'est demandé dans le parcours de qualification.</div>
        <Button asChild size="lg" className="mt-7"><Link to="/onboarding">Demander un devis <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
      </div>
    </section>
  );
}
