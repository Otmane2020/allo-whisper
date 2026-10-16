import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getOliviaSalesContext, saveOliviaSalesContext } from "@/lib/olivia-sales-context.functions";

export const Route = createFileRoute("/superadmin/olivia")({
  head: () => ({ meta: [
    { title: "Contexte commercial Olivia | AlloClient" },
    { name: "description", content: "Administration des connaissances commerciales d’Olivia AlloClient." },
    { property: "og:title", content: "Contexte commercial Olivia | AlloClient" },
    { property: "og:description", content: "Gestion des informations commerciales d’Olivia." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: OliviaContextPage,
});

const FIELDS = [
  { key: "product_summary", label: "Présentation du produit", max: 2500 },
  { key: "features", label: "Fonctionnalités réellement disponibles", max: 4000 },
  { key: "faq", label: "FAQ commerciale", max: 6000 },
  { key: "objections", label: "Réponses aux objections", max: 4000 },
  { key: "language_instructions", label: "Consignes linguistiques et de prononciation", max: 2500 },
] as const;
type FieldName = typeof FIELDS[number]["key"];
type FormData = Record<FieldName, string>;
const EMPTY: FormData = { product_summary: "", features: "", faq: "", objections: "", language_instructions: "" };

function OliviaContextPage() {
  const load = useServerFn(getOliviaSalesContext);
  const save = useServerFn(saveOliviaSalesContext);
  const query = useQuery({ queryKey: ["olivia-sales-context"], queryFn: () => load({ data: undefined }) });
  const [form, setForm] = useState<FormData>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (query.data?.context) {
      const d = query.data.context;
      setForm(Object.fromEntries(FIELDS.map(({ key }) => [key, String(d[key] ?? "")])) as FormData);
    }
  }, [query.data?.context]);
  const submit = async () => {
    setSaving(true); setMessage("");
    try {
      await save({ data: form });
      await query.refetch();
      setMessage("Contexte enregistré. Il sera disponible dès le prochain appel Olivia, sans redéploiement de la passerelle.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Enregistrement impossible"); }
    finally { setSaving(false); }
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Olivia — Contexte commercial dynamique</h1>
        <p className="mt-2 text-sm text-muted-foreground">Ces informations sont chargées par la passerelle AlloClient au début de chaque appel commercial. Les règles de sécurité de l'agent restent prioritaires.</p>
        <p className="text-xs text-muted-foreground">Dernière mise à jour : {query.data?.context?.updated_at ? new Date(query.data.context.updated_at).toLocaleString("fr-FR") : "—"}</p>
      </header>
      {query.isLoading ? <p>Chargement…</p> : query.error ? <p className="text-destructive">Erreur de chargement : {String(query.error)}</p> : (
        <>
          <div className="space-y-5 rounded-xl border bg-card p-5">
            {FIELDS.map(({ key, label, max }) => (
              <label key={key} className="block space-y-2">
                <span className="font-semibold">{label}</span>
                <Textarea rows={key === "faq" ? 6 : 4} maxLength={max} value={form[key]} onChange={(e) => setForm((v) => ({ ...v, [key]: e.target.value }))} />
                <span className="block text-right text-xs text-muted-foreground">{form[key].length} / {max}</span>
              </label>
            ))}
            <div className="flex flex-wrap items-center gap-4"><Button onClick={() => void submit()} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer le contexte"}</Button><p role="status" className="text-sm">{message}</p></div>
          </div>
          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-bold">Tarification personnalisée — contexte vocal d'Olivia</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Olivia ne reçoit plus de grilles de forfaits, frais d'installation, minutes ou coûts opérateur.
              Elle n'indique le prix d'appel que si le prospect lui pose la question.
            </p>
            <p className="mt-3 text-2xl font-bold">À partir de {query.data?.pricing?.from_monthly_eur?.toLocaleString("fr-FR") ?? "9,99"} € / mois</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Devis adapté après qualification : volume des appels, fonctionnalités, intégrations, langues et transferts.
              Les anciens prix éventuels de vos FAQ sauvegardées sont filtrés avant tout appel.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
