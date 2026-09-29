import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CheckCircle2, Loader2, PhoneCall, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  listSalesProspects,
  createSalesProspect,
  updateSalesProspect,
  enrichSalesProspect,
  generateProspectPitch,
  importProspectsCsv,
  callSalesProspect,
  getProspectFunnelKpis,
} from "@/lib/prospects.functions";
import { FUNNEL_STAGES, PROSPECT_INTENTS } from "@/lib/prospect-funnel";

export const Route = createFileRoute("/superadmin/prospects")({ component: ProspectsPage });

const CALL_OUTCOME_OPTIONS = [
  ["", "Tous les résultats"],
  ["never_called", "Jamais appelé"],
  ["repondu", "Répondu"],
  ["messagerie", "Messagerie / boîte vocale"],
  ["sans_reponse", "Sans réponse"],
  ["telephone_eteint", "Téléphone éteint"],
  ["injoignable", "Injoignable"],
  ["occupe", "Occupé"],
  ["refuse", "Refusé"],
  ["echec", "Échec"],
] as const;

function normalizeFilterText(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getProspectCallOutcome(prospect: any) {
  const action = normalizeFilterText(prospect?.last_action);
  const status = normalizeFilterText(prospect?.status);
  const calls = Number(prospect?.call_count ?? 0);

  if (!calls && !prospect?.last_call_at) return "never_called";
  if (/messagerie|boite vocale|repondeur|message laisse/.test(action)) return "messagerie";
  if (/telephone eteint|abonne absent|eteint/.test(action)) return "telephone_eteint";
  if (/aucune reponse|sans reponse|no answer/.test(action)) return "sans_reponse";
  if (/injoignable|indisponible reseau|network unavailable/.test(action)) return "injoignable";
  if (/occupe|busy/.test(action)) return "occupe";
  if (/refuse|rejected|decline/.test(action)) return "refuse";
  if (/echec|erreur|numero invalide|failed/.test(action)) return "echec";
  if (/repondu|conversation|appel termine|contacte/.test(action) || ["answered", "repondu"].includes(status))
    return "repondu";
  return calls > 0 ? "repondu" : "never_called";
}

function getCallOutcomeLabel(outcome: string) {
  return (
    CALL_OUTCOME_OPTIONS.find(([value]) => value === outcome)?.[1] ??
    "À vérifier"
  );
}

function parseProspectContext(value?: string | null) {
  const raw = value?.trim() || "";
  const sourceMarker = /\n\nDonnées publiques du site officiel[^:]*:\s*/i;
  const markerMatch = sourceMarker.exec(raw);
  const importedBlock = markerMatch ? raw.slice(0, markerMatch.index) : raw;
  const sourcesBlock = markerMatch ? raw.slice(markerMatch.index + markerMatch[0].length) : "";
  const imported = importedBlock
    .replace(/^(?:Fiche importée\s*:\s*)+/i, "")
    .replace(/(?:\s*Fiche importée\s*:\s*)+/gi, "\n")
    .trim();

  const readable = (sourcesBlock || imported)
    .replace(/(?:Fiche importée\s*:\s*)+/gi, " ")
    .replace(/Données publiques du site officiel[^:]*:\s*/gi, " ")
    .replace(/\[Source https?:\/\/[^\]]+\]/gi, " ")
    .replace(/&(?:#0?39|apos);/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\\\//g, "/")
    .replace(/\s+/g, " ")
    .trim();

  const jsonValue = (key: string) =>
    readable.match(new RegExp(`["']${key}["']\\s*:\\s*["']([^"']+)["']`, "i"))?.[1];
  const email = jsonValue("email") || readable.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
  const publicPhone = jsonValue("telePhone") || jsonValue("telephone");
  const street = jsonValue("streetAddress");
  const postalCode = jsonValue("postalCode");
  const locality = jsonValue("addressLocality")?.trim();
  const address = [street, postalCode, locality].filter(Boolean).join(", ");
  const rating = jsonValue("ratingValue");
  const reviewCount = jsonValue("reviewCount");
  const opens = jsonValue("opens");
  const closes = jsonValue("closes");

  const rejectedSentence =
    /skip to|mot de passe|s'identifier|créer un compte|mentions légales|aperçu rapide|connectez-vous|politique de confidentialité|cookies?|tous droits réservés/i;
  const summarySentences = readable
    .replace(/\{[\s\S]*?"@context"[\s\S]*?\}\s*/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(
      (sentence, index, all) =>
        sentence.length >= 70 &&
        sentence.length <= 360 &&
        !rejectedSentence.test(sentence) &&
        all.indexOf(sentence) === index,
    )
    .slice(0, 3);
  const summary = summarySentences.join(" ").slice(0, 900);

  const signals = [
    /grossiste|revendeur|\bb2b\b/i.test(readable) && "Clientèle professionnelle / B2B",
    /livraison\s+(?:rapide|en\s+\d|partout|à domicile)/i.test(readable) &&
      "Livraison mise en avant",
    /commande|commander|catalogue/i.test(readable) && "Prise de commandes et catalogue",
    /sav|service après-vente|retour|remboursement/i.test(readable) && "SAV et retours",
    /rendez-vous|réservation|créneau/i.test(readable) && "Rendez-vous ou créneaux",
    /prix|tarif|devis/i.test(readable) && "Questions de prix ou devis",
  ].filter(Boolean) as string[];

  const callNeeds = [
    /livraison|expédition|transporteur/i.test(readable) &&
      "Répondre aux questions de livraison et de suivi",
    /commande|catalogue|produit|stock/i.test(readable) &&
      "Qualifier les demandes produit, stock et commande",
    /sav|retour|remboursement|réclamation/i.test(readable) &&
      "Recueillir et orienter les demandes SAV",
    /professionnel|revendeur|grossiste|devis/i.test(readable) &&
      "Identifier les professionnels et demandes de devis",
    /rendez-vous|réservation|créneau/i.test(readable) && "Proposer ou modifier un rendez-vous",
  ].filter(Boolean) as string[];

  const parsedSources = sourcesBlock
    .split(/\n\n(?=\[Source )/)
    .map((chunk) => {
      const match = chunk.trim().match(/^\[Source ([^\]]+)\]\s*([\s\S]*)$/);
      if (!match) return null;
      const url = (match[1] ?? "").trim();
      const content = (match[2] ?? "").replace(/\s+/g, " ").trim();
      let label = url;
      try {
        const parsed = new URL(url);
        label = parsed.pathname === "/" ? "Page d’accueil" : parsed.pathname.replace(/^\//, "");
      } catch {
        // L'URL brute reste le libellé si elle est invalide.
      }
      return { url, label, content };
    })
    .filter((source): source is { url: string; label: string; content: string } => Boolean(source));
  const sources = Array.from(
    new Map(parsedSources.map((source) => [source.url.replace(/\/$/, ""), source])).values(),
  );

  return {
    imported,
    sources,
    summary,
    contact: { email, publicPhone, address, rating, reviewCount, opens, closes },
    signals,
    callNeeds,
  };
}

function ProspectsPage() {
  const load = useServerFn(listSalesProspects),
    create = useServerFn(createSalesProspect),
    update = useServerFn(updateSalesProspect),
    enrich = useServerFn(enrichSalesProspect),
    generate = useServerFn(generateProspectPitch),
    importCsv = useServerFn(importProspectsCsv),
    callProspect = useServerFn(callSalesProspect),
    loadKpis = useServerFn(getProspectFunnelKpis);
  const query = useQuery({
    queryKey: ["sales-prospects"],
    queryFn: () => load({ data: undefined }),
  });
  const kpiQuery = useQuery({
    queryKey: ["prospect-funnel-kpis"],
    queryFn: () => loadKpis({ data: undefined }),
  });
  const [companyName, setCompanyName] = useState(""),
    [phone, setPhone] = useState(""),
    [activity, setActivity] = useState(""),
    [website, setWebsite] = useState(""),
    [selected, setSelected] = useState<any>(null),
    [note, setNote] = useState(""),
    [websiteDraft, setWebsiteDraft] = useState(""),
    [crawlingId, setCrawlingId] = useState<string | null>(null),
    [crawlResult, setCrawlResult] = useState<{
      ok: boolean;
      title: string;
      message: string;
    } | null>(null),
    [callTarget, setCallTarget] = useState<any>(null),
    [callingId, setCallingId] = useState<string | null>(null),
    [searchFilter, setSearchFilter] = useState(""),
    [callOutcomeFilter, setCallOutcomeFilter] = useState(""),
    [funnelFilter, setFunnelFilter] = useState(""),
    [intentFilter, setIntentFilter] = useState(""),
    [actionResult, setActionResult] = useState<{
      ok: boolean;
      title: string;
      message: string;
    } | null>(null);
  const open = (p: any) => {
    setSelected(p);
    setNote(p.notes || "");
    setWebsiteDraft(p.website || "");
  };
  const add = async () => {
    if (!companyName.trim()) return;
    const r = await create({ data: { companyName, phone, activity, website } });
    if (r.ok) {
      setCompanyName("");
      setPhone("");
      setActivity("");
      setWebsite("");
      await query.refetch();
    }
  };
  const status = async (p: any, s: string) => {
    const r = await update({
      data: { id: p.id, funnelStage: s as (typeof FUNNEL_STAGES)[number] },
    });
    if (r.ok) {
      await query.refetch();
      await kpiQuery.refetch();
    }
  };
  const setIntent = async (p: any, intent: string) => {
    const r = await update({
      data: { id: p.id, intent: intent ? (intent as (typeof PROSPECT_INTENTS)[number]) : null },
    });
    if (r.ok) await query.refetch();
  };
  const crawl = async (p: any) => {
    if (!p.website)
      return setCrawlResult({
        ok: false,
        title: "Site manquant",
        message: "Ajoutez d'abord le site officiel du prospect.",
      });
    setCrawlingId(p.id);
    try {
      const r = await enrich({ data: { id: p.id } });
      if (r.ok) {
        await query.refetch();
        if (selected?.id === p.id) setSelected(r.prospect);
        setCrawlResult({
          ok: true,
          title: "Contexte enrichi",
          message: `Le site de ${p.company_name} a été analysé. Le contexte, la plateforme et le statut e-commerce ont été mis à jour.`,
        });
      } else setCrawlResult({ ok: false, title: "Crawl impossible", message: r.message });
    } catch {
      setCrawlResult({
        ok: false,
        title: "Crawl impossible",
        message: "Une erreur inattendue s'est produite pendant l'analyse du site.",
      });
    } finally {
      setCrawlingId(null);
    }
  };
  const regenerate = async (p: any) => {
    const r = await generate({ data: { id: p.id } });
    if (r.ok) {
      setSelected(r.prospect);
      await query.refetch();
    } else {
      setActionResult({
        ok: false,
        title: "Génération impossible",
        message: r.message,
      });
    }
  };
  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = await importCsv({ data: { csv: await file.text() } });
    if (r.ok) {
      setActionResult({
        ok: true,
        title: "Import terminé",
        message: `${r.imported} prospects importés.`,
      });
      await query.refetch();
    } else {
      setActionResult({ ok: false, title: "Import impossible", message: r.message });
    }
  };
  const launchCall = async () => {
    if (!callTarget) return;
    const p = callTarget;
    setCallingId(p.id);
    try {
      const r = await callProspect({ data: { id: p.id } });
      setCallTarget(null);
      setActionResult({
        ok: r.ok,
        title: r.ok ? "Appel lancé" : "Appel non lancé",
        message: r.message,
      });
      if (r.ok) await query.refetch();
    } catch {
      setCallTarget(null);
      setActionResult({
        ok: false,
        title: "Appel non lancé",
        message: "Une erreur inattendue s'est produite pendant le lancement de l'appel.",
      });
    } finally {
      setCallingId(null);
    }
  };
  const prospects = query.data?.prospects ?? [];
  const filteredProspects = useMemo(() => {
    const needle = normalizeFilterText(searchFilter).trim();
    return prospects.filter((p: any) => {
      if (needle) {
        const haystack = normalizeFilterText(
          [p.company_name, p.phone, p.activity, p.city, p.website, p.contact_name]
            .filter(Boolean)
            .join(" "),
        );
        if (!haystack.includes(needle)) return false;
      }
      if (callOutcomeFilter && getProspectCallOutcome(p) !== callOutcomeFilter) return false;
      if (funnelFilter && (p.funnel_stage || "a_appeler") !== funnelFilter) return false;
      if (intentFilter && (p.intent || "") !== intentFilter) return false;
      return true;
    });
  }, [prospects, searchFilter, callOutcomeFilter, funnelFilter, intentFilter]);

  const hasActiveFilters = Boolean(
    searchFilter || callOutcomeFilter || funnelFilter || intentFilter,
  );
  const organizedContext = parseProspectContext(selected?.context || selected?.notes);
  return (
    <div>
      <h1 className="font-display text-2xl font-bold">Prospects commerciaux</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Ajoutez un site pour enrichir automatiquement le contexte avant l’appel.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        {[
          ["Prospects", "total"],
          ["Joints", "joints"],
          ["Liens envoyés", "liens_envoyes"],
          ["Tests faits", "tests_faits"],
          ["Démos", "demos"],
          ["Essais", "essais"],
          ["Clients", "clients"],
        ].map(([label, key]) => (
          <div key={key} className="rounded-xl border bg-card p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-bold">{(kpiQuery.data?.kpis as Record<string, number> | undefined)?.[key ?? ""] ?? 0}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-2 rounded-2xl border bg-card p-4 sm:grid-cols-5">
        <Input
          placeholder="Commerce / magasin"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
        />
        <Input placeholder="Téléphone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Input
          placeholder="Activité"
          value={activity}
          onChange={(e) => setActivity(e.target.value)}
        />
        <Input
          placeholder="Site web (https://...)"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
        <Button onClick={() => void add()}>Ajouter</Button>
      </div>
      <div className="mt-6 rounded-2xl border bg-card p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <Input
            placeholder="Rechercher entreprise, téléphone, activité…"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
          />
          <select
            className="h-10 rounded-md border bg-background px-3 text-sm"
            value={callOutcomeFilter}
            onChange={(e) => setCallOutcomeFilter(e.target.value)}
          >
            {CALL_OUTCOME_OPTIONS.map(([value, label]) => (
              <option key={value || "all"} value={value}>{label}</option>
            ))}
          </select>
          <select
            className="h-10 rounded-md border bg-background px-3 text-sm"
            value={funnelFilter}
            onChange={(e) => setFunnelFilter(e.target.value)}
          >
            <option value="">Tous les entonnoirs</option>
            <option value="a_appeler">À appeler</option>
            <option value="contacte">Contacté</option>
            <option value="lien_envoye">Lien envoyé</option>
            <option value="test_fait">Test fait</option>
            <option value="demo_planifiee">Démo planifiée</option>
            <option value="essai">Essai</option>
            <option value="client">Client</option>
            <option value="pas_interesse">Pas intéressé</option>
            <option value="plus_tard">Plus tard</option>
          </select>
          <select
            className="h-10 rounded-md border bg-background px-3 text-sm"
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value)}
          >
            <option value="">Toutes les intentions</option>
            <option value="achat">Achat</option>
            <option value="information">Information</option>
            <option value="reclamation">Réclamation</option>
            <option value="curiosite">Curiosité</option>
            <option value="demo">Démo</option>
            <option value="rappel">Rappel</option>
          </select>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{filteredProspects.length}</span>
              {" "}sur {prospects.length} prospects
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearchFilter("");
                  setCallOutcomeFilter("");
                  setFunnelFilter("");
                  setIntentFilter("");
                }}
              >
                Réinitialiser
              </Button>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[1320px] text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-3">Entreprise</th>
              <th className="p-3">Téléphone</th>
              <th className="p-3">Activité</th>
              <th className="p-3">Site</th>
              <th className="p-3">Appels</th>
              <th className="p-3">Dernier résultat</th>
              <th className="p-3">Intention</th>
              <th className="p-3">Entonnoir</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredProspects.map((p: any) => (
              <tr className="border-b last:border-0" key={p.id}>
                <td className="p-3 font-medium">{p.company_name}</td>
                <td className="p-3">{p.phone || "—"}</td>
                <td className="p-3">{p.activity || "—"}</td>
                <td className="p-3">
                  {p.website ? (
                    <a
                      className="text-primary underline"
                      href={p.website}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Ouvrir
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="p-3">{p.call_count ?? 0}</td>
                <td className="p-3">
                  <span className="inline-flex rounded-full border bg-background px-2.5 py-1 text-xs font-medium">
                    {getCallOutcomeLabel(getProspectCallOutcome(p))}
                  </span>
                </td>
                <td className="p-3">
                  <select
                    className="rounded-lg border bg-background px-2 py-1 text-xs"
                    value={p.intent || ""}
                    onChange={(e) => void setIntent(p, e.target.value)}
                  >
                    <option value="">À qualifier</option>
                    <option value="achat">Achat</option>
                    <option value="information">Information</option>
                    <option value="reclamation">Réclamation</option>
                    <option value="curiosite">Curiosité</option>
                    <option value="demo">Démo</option>
                    <option value="rappel">Rappel</option>
                  </select>
                </td>
                <td className="p-3">
                  <select
                    className="rounded-lg border bg-background px-2 py-1 text-xs"
                    value={p.funnel_stage || "a_appeler"}
                    onChange={(e) => void status(p, e.target.value)}
                  >
                    <option value="a_appeler">À appeler</option>
                    <option value="contacte">Contacté</option>
                    <option value="lien_envoye">Lien envoyé</option>
                    <option value="test_fait">Test fait</option>
                    <option value="demo_planifiee">Démo planifiée</option>
                    <option value="essai">Essai</option>
                    <option value="client">Client</option>
                    <option value="pas_interesse">Pas intéressé</option>
                    <option value="plus_tard">Plus tard</option>
                  </select>
                </td>
                <td className="flex gap-2 p-3">
                  <Button size="sm" variant="outline" onClick={() => open(p)}>
                    Contexte
                  </Button>
                  {p.website && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={crawlingId !== null}
                      onClick={() => void crawl(p)}
                    >
                      {crawlingId === p.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {crawlingId === p.id ? "Analyse…" : "Crawler"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    disabled={!p.phone || p.status === "do_not_call" || p.do_not_contact}
                    onClick={() => setCallTarget(p)}
                  >
                    Appeler avec l’IA
                  </Button>
                  {p.phone && p.status !== "do_not_call" && !p.do_not_contact ? (
                    <Button asChild size="sm" variant="outline">
                      <Link
                        to="/dashboard/centre-appels"
                        search={{ prospect: p.id, auto: "1" }}
                      >
                        <PhoneCall className="mr-2 h-4 w-4" />
                        Appeler depuis Call Center
                      </Link>
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled>
                      <PhoneCall className="mr-2 h-4 w-4" />
                      Appeler depuis Call Center
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {!query.isLoading && filteredProspects.length === 0 && (
              <tr>
                <td colSpan={9} className="p-8 text-center text-sm text-muted-foreground">
                  Aucun prospect ne correspond à ces filtres.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {selected && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-card p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold">{selected.company_name}</h2>
                <p className="text-sm text-muted-foreground">
                  {selected.activity || "Activité non renseignée"} ·{" "}
                  {selected.phone || "Pas de téléphone"}
                </p>
              </div>
              <Button variant="ghost" onClick={() => setSelected(null)}>
                Fermer
              </Button>
            </div>
            <div className="mt-5 grid gap-4 text-sm">
              <div>
                <h3 className="font-semibold">Site et contexte crawlé</h3>
                <div className="mt-2 flex gap-2">
                  <Input
                    value={websiteDraft}
                    onChange={(e) => setWebsiteDraft(e.target.value)}
                    placeholder="https://site-officiel.fr"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const r = await update({ data: { id: selected.id, website: websiteDraft } });
                      if (r.ok) {
                        setSelected(r.prospect);
                        await query.refetch();
                      } else {
                        setActionResult({
                          ok: false,
                          title: "Enregistrement impossible",
                          message: r.message,
                        });
                      }
                    }}
                  >
                    Enregistrer
                  </Button>
                </div>
                {selected.maps_url && (
                  <a
                    className="mt-2 block text-xs text-muted-foreground underline"
                    href={selected.maps_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Voir la fiche Google Maps pour retrouver le site officiel
                  </a>
                )}
                {selected.website && (
                  <a
                    className="text-primary underline"
                    href={selected.website}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selected.website}
                  </a>
                )}
                <div className="mt-4 grid gap-3">
                  <div className="rounded-xl border bg-background p-4">
                    <h4 className="font-semibold">Informations clés</h4>
                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                      {[
                        ["Activité", selected.activity || "Non renseignée"],
                        [
                          "Localisation",
                          [selected.city, selected.zone].filter(Boolean).join(" · ") ||
                            "Non renseignée",
                        ],
                        ["Plateforme", selected.platform || "Non détectée"],
                        [
                          "Boutique en ligne",
                          selected.e_shop == null
                            ? "Non déterminé"
                            : selected.e_shop
                              ? "Oui"
                              : "Non",
                        ],
                        ["Intention", selected.intent || "À qualifier"],
                        [
                          "Étape commerciale",
                          selected.funnel_stage || selected.status || "À vérifier",
                        ],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            {label}
                          </dt>
                          <dd className="mt-1 font-medium">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="rounded-xl border bg-background p-4">
                    <h4 className="font-semibold">Synthèse de l’activité</h4>
                    <p className="mt-2 leading-6 text-muted-foreground">
                      {organizedContext.summary ||
                        selected.activity ||
                        "Aucune synthèse disponible. Lancez le crawl pour analyser le site."}
                    </p>
                  </div>

                  {(organizedContext.contact.email ||
                    organizedContext.contact.publicPhone ||
                    organizedContext.contact.address ||
                    organizedContext.contact.rating) && (
                    <div className="rounded-xl border bg-background p-4">
                      <h4 className="font-semibold">Coordonnées publiques détectées</h4>
                      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                        {organizedContext.contact.address && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Adresse</dt>
                            <dd className="font-medium">{organizedContext.contact.address}</dd>
                          </div>
                        )}
                        {organizedContext.contact.publicPhone && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Téléphone du site</dt>
                            <dd className="font-medium">{organizedContext.contact.publicPhone}</dd>
                          </div>
                        )}
                        {organizedContext.contact.email && (
                          <div>
                            <dt className="text-xs text-muted-foreground">E-mail</dt>
                            <dd className="font-medium">{organizedContext.contact.email}</dd>
                          </div>
                        )}
                        {organizedContext.contact.rating && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Avis publics</dt>
                            <dd className="font-medium">
                              {organizedContext.contact.rating}/5
                              {organizedContext.contact.reviewCount
                                ? ` · ${organizedContext.contact.reviewCount} avis`
                                : ""}
                            </dd>
                          </div>
                        )}
                        {organizedContext.contact.opens && organizedContext.contact.closes && (
                          <div>
                            <dt className="text-xs text-muted-foreground">Horaires détectés</dt>
                            <dd className="font-medium">
                              {organizedContext.contact.opens}–{organizedContext.contact.closes}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}

                  {organizedContext.signals.length > 0 && (
                    <div className="rounded-xl border bg-background p-4">
                      <h4 className="font-semibold">Signaux commerciaux</h4>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {organizedContext.signals.map((signal) => (
                          <span
                            key={signal}
                            className="rounded-full border px-3 py-1 text-xs font-medium"
                          >
                            {signal}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {organizedContext.callNeeds.length > 0 && (
                    <div className="rounded-xl border bg-background p-4">
                      <h4 className="font-semibold">Besoins à explorer pendant l’appel</h4>
                      <ul className="mt-3 grid gap-2 text-muted-foreground">
                        {organizedContext.callNeeds.map((need) => (
                          <li key={need}>• {need}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {organizedContext.sources.length > 0 && (
                    <div className="rounded-xl border bg-background p-4">
                      <h4 className="font-semibold">
                        Sources analysées ({organizedContext.sources.length})
                      </h4>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Le contenu technique et le JSON sont masqués. Seules les informations utiles
                        apparaissent dans la synthèse ci-dessus.
                      </p>
                      <div className="mt-3 grid gap-2">
                        {organizedContext.sources.map((source) => (
                          <div
                            key={source.url}
                            className="flex items-center justify-between gap-3 rounded-lg border p-3"
                          >
                            <div className="min-w-0">
                              <p className="font-medium">{source.label}</p>
                              <p className="truncate text-xs text-muted-foreground">{source.url}</p>
                            </div>
                            <a
                              className="shrink-0 text-xs font-medium text-primary underline"
                              href={source.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Voir la page
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {selected.website && (
                  <Button
                    className="mt-2"
                    size="sm"
                    variant="outline"
                    disabled={crawlingId !== null}
                    onClick={() => void crawl(selected)}
                  >
                    {crawlingId === selected.id && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {crawlingId === selected.id ? "Analyse du site…" : "Actualiser le crawl"}
                  </Button>
                )}
              </div>
              <div>
                <h3 className="font-semibold">Notes de suivi</h3>
                <textarea
                  className="mt-1 min-h-24 w-full rounded-lg border bg-background p-2"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ajouter une note commerciale..."
                />
                <Button
                  className="mt-2"
                  size="sm"
                  onClick={async () => {
                    const r = await update({ data: { id: selected.id, notes: note } });
                    if (r.ok) {
                      setSelected(r.prospect);
                      await query.refetch();
                    }
                  }}
                >
                  Enregistrer la note
                </Button>
              </div>
              <div>
                <h3 className="font-semibold">Suivi</h3>
                <p className="text-muted-foreground">
                  Statut : {selected.status || "À vérifier"} · Appels : {selected.call_count ?? 0} ·
                  Dernier appel :{" "}
                  {selected.last_call_at
                    ? new Date(selected.last_call_at).toLocaleString("fr-FR")
                    : "Jamais"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      <Dialog
        open={Boolean(callTarget)}
        onOpenChange={(open) => {
          if (!open && !callingId) setCallTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <PhoneCall className="h-5 w-5" />
            </div>
            <DialogTitle>Lancer l’appel</DialogTitle>
            <DialogDescription>
              {callTarget ? (
                <>
                  Confirmer l’appel vers <span className="font-semibold text-foreground">{callTarget.company_name}</span>
                  {" "}au <span className="font-semibold text-foreground">{callTarget.phone}</span>.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border bg-muted/30 p-3 text-sm">
            Olivia appellera ce prospect depuis le module Prospects avec le contexte commercial enregistré.
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={Boolean(callingId)}
              onClick={() => setCallTarget(null)}
            >
              Annuler
            </Button>
            <Button disabled={Boolean(callingId)} onClick={() => void launchCall()}>
              {callingId && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {callingId ? "Lancement…" : "Lancer l’appel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(actionResult)} onOpenChange={(open) => !open && setActionResult(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex items-start gap-3">
              {actionResult?.ok ? (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-green-600" />
              ) : (
                <XCircle className="h-6 w-6 shrink-0 text-destructive" />
              )}
              <div>
                <DialogTitle>{actionResult?.title}</DialogTitle>
                <DialogDescription className="mt-2">{actionResult?.message}</DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setActionResult(null)}>Fermer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {crawlResult && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-xl">
            <div className="flex items-start gap-3">
              {crawlResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-6 w-6 text-green-600" />
              ) : (
                <XCircle className="mt-0.5 h-6 w-6 text-destructive" />
              )}
              <div className="flex-1">
                <h2 className="text-lg font-bold">{crawlResult.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{crawlResult.message}</p>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <Button onClick={() => setCrawlResult(null)}>Fermer</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
