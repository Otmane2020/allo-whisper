import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Mail, Phone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listAdminQuotes, updateAdminQuoteStatus, listAdminProspectionQuotes, updateAdminProspectionQuoteStatus } from "@/lib/quote.functions";
import { listCustomQuoteOffers } from "@/lib/custom-quote.functions";
import { CustomOfferEditor } from "@/components/superadmin/custom-offer-editor";

export const Route = createFileRoute("/superadmin/devis")({
  head: () => ({ meta: [{ title: "Demandes de devis — AlloClient" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: QuotesPage,
});

const labels: Record<string, string> = {
  new: "Nouveau", reviewing: "En étude", approved: "Approuvé", quoted: "Checkout envoyé",
  accepted: "Accepté", closed: "Clôturé",
};
const volumes: Record<string, string> = {
  "moins-de-20": "Moins de 20", "20-100": "20 à 100", "100-500": "100 à 500",
  "plus-de-500": "Plus de 500", inconnu: "Non renseigné",
};
function QuotesPage() {
  const load = useServerFn(listAdminQuotes);
  const loadOffers = useServerFn(listCustomQuoteOffers);
  const offersQuery = useQuery({ queryKey: ["superadmin-custom-quote-offers"], queryFn: () => loadOffers({}), refetchInterval: 20000 });
  const update = useServerFn(updateAdminQuoteStatus);
  const loadProspection = useServerFn(listAdminProspectionQuotes);
  const updateProspection = useServerFn(updateAdminProspectionQuoteStatus);
  const prospection = useQuery({ queryKey: ["superadmin-prospection-quotes"], queryFn: () => loadProspection({}), refetchInterval: 30000 });
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: ["superadmin-quotes"], queryFn: () => load({}), refetchInterval: 30000,
  });
  const quotes = data?.ok ? data.quotes : [];
  const offerFor = (module: "standard" | "prospection", userId: string) =>
    offersQuery.data?.offers?.find((offer) => offer.module === module && offer.user_id === userId);
  const reloadAll = async () => { await Promise.all([refetch(), prospection.refetch(), offersQuery.refetch()]); };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-primary"><ClipboardList className="h-4 w-4" /> Relation commerciale</p>
          <h1 className="mt-2 font-display text-3xl font-bold">Demandes de devis</h1>
          <p className="mt-2 text-sm text-muted-foreground">Approuvez une demande, configurez son offre Stripe personnalisée, puis suivez son Checkout et son règlement.</p>
        </div>
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className="mr-2 h-4 w-4" /> Actualiser</Button>
      </div>
      <h2 className="font-display text-xl font-bold">Standard téléphonique</h2>
      {isPending ? <p className="text-sm text-muted-foreground">Chargement des demandes…</p>
      : !data?.ok ? <p className="text-sm text-destructive">Impossible de consulter les devis.</p>
      : quotes.length === 0 ? (
        <div className="rounded-3xl border bg-card p-12 text-center text-sm text-muted-foreground">
          Aucune demande pour le moment. Les nouvelles demandes seront enregistrées ici.
        </div>
      ) : (
        <div className="space-y-4">
          {quotes.map((quote) => (
            <article key={quote.business_id} className="rounded-2xl border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold">{quote.company_name}</h2>
                    <Badge variant="secondary">{labels[quote.status] ?? quote.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(quote.updated_at).toLocaleString("fr-FR")} · {quote.agent_name || "Conseiller à définir"} · {volumes[quote.call_volume] ?? "Volume à préciser"} appels/mois
                  </p>
                  {quote.website && <p className="mt-2 text-xs text-muted-foreground">{quote.website}</p>}
                </div>
                <div className="text-xs font-medium text-muted-foreground">Suivi du dossier
                  {["quoted", "accepted", "closed"].includes(quote.status) ? (
                    <p className="mt-1 rounded-lg border bg-secondary/40 px-3 py-2 text-sm">{labels[quote.status]}</p>
                  ) : (
                    <select className="mt-1 block rounded-lg border bg-background px-3 py-2 text-sm" value={quote.status}
                      onChange={async (event) => {
                        const result = await update({ data: {
                          businessId: quote.business_id,
                          status: event.target.value as "new" | "reviewing" | "approved" | "closed",
                        } });
                        result.ok ? toast.success(result.message) : toast.error(result.message);
                        if (result.ok) await reloadAll();
                      }}>
                      {(["new", "reviewing", "approved", "closed"] as const).map(key => <option key={key} value={key}>{labels[key]}</option>)}
                    </select>
                  )}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-4 text-sm">
                <a className="flex items-center gap-1 text-primary hover:underline" href={"mailto:" + quote.contact_email}><Mail className="h-4 w-4" /> {quote.contact_email}</a>
                <a className="flex items-center gap-1 text-primary hover:underline" href={"tel:" + quote.contact_phone}><Phone className="h-4 w-4" /> {quote.contact_phone}</a>
                {quote.contact_name && <span>{quote.contact_name}</span>}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-secondary/40 p-4 text-sm">
                  <p className="text-xs font-semibold text-muted-foreground">Besoins</p>
                  <p className="mt-2 whitespace-pre-wrap">{quote.needs}</p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-4 text-sm">
                  <p className="text-xs font-semibold text-muted-foreground">Numéro · Précisions</p>
                  <p className="mt-2">{quote.line_preference}</p>
                  <p className="mt-2 whitespace-pre-wrap">{quote.comments || "Aucune précision."}</p>
                </div>
              </div>
              <CustomOfferEditor module="standard" userId={quote.business_id} companyName={quote.company_name}
                status={quote.status} offer={offerFor("standard", quote.business_id)} refresh={reloadAll} />
            </article>
          ))}
        </div>
      )}

      <section className="space-y-4 border-t pt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Produit complémentaire</p>
            <h2 className="font-display text-xl font-bold">Prospection téléphonique</h2></div>
          <Button variant="outline" size="sm" onClick={() => void prospection.refetch()}>Actualiser Prospection</Button>
        </div>
        {prospection.isPending ? <p className="text-sm text-muted-foreground">Chargement…</p>
        : !prospection.data?.ok ? <p className="text-sm text-destructive">Demandes Prospection indisponibles.</p>
        : prospection.data.quotes.length === 0 ? <p className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">Aucune demande Prospection.</p>
        : prospection.data.quotes.map((quote) => (
          <article key={quote.user_id} className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-lg font-bold">{quote.company_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{quote.estimated_calls} appels/mois · {new Date(quote.updated_at).toLocaleString("fr-FR")}</p>
                <a className="mt-2 inline-flex items-center gap-2 text-sm text-primary hover:underline" href={"mailto:" + quote.contact_email}>
                  <Mail className="h-4 w-4" /> {quote.contact_email}
                </a>
              </div>
              {["quoted", "accepted", "closed"].includes(quote.status)
                ? <span className="rounded-lg border bg-secondary/40 px-3 py-2 text-sm">{labels[quote.status]}</span>
                : <select aria-label="Statut du devis Prospection" className="rounded-lg border bg-background px-3 py-2 text-sm" value={quote.status}
                    onChange={async (e) => {
                      const result = await updateProspection({ data: {
                        userId: quote.user_id,
                        status: e.target.value as "new" | "reviewing" | "approved" | "closed",
                      } });
                      if (result.ok) { toast.success(result.message); await reloadAll(); }
                      else toast.error(result.message);
                    }}>
                    {(["new", "reviewing", "approved", "closed"] as const).map(key => <option key={key} value={key}>{labels[key]}</option>)}
                  </select>}
            </div>
            <p className="mt-4 whitespace-pre-wrap rounded-xl bg-secondary/40 p-4 text-sm">{quote.needs}</p>
            <CustomOfferEditor module="prospection" userId={quote.user_id} companyName={quote.company_name}
              status={quote.status} offer={offerFor("prospection", quote.user_id)} refresh={reloadAll} />
          </article>
        ))}
      </section>
    </div>
  );
}
