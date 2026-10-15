import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Filter, Loader2, PhoneCall, RotateCcw, Search, XCircle } from "lucide-react";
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
import { hasWeakOliviaPositioning } from "@/lib/olivia-brief-quality";
import { getProspectCallHistory, generateProspectAiReport } from "@/lib/prospect-call-reports.functions";

export const Route = createFileRoute("/superadmin/prospects")({ component: ProspectsPage });

const CALL_OUTCOME_OPTIONS = [
  ["", "Tous les résultats"],
  ["never_called", "Jamais appelé"],
  ["sonnerie", "En cours / sonnerie"],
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
  if (/appel en cours|sonnerie|ringing/.test(action) || ["calling", "sonnerie", "en_cours"].includes(status))
    return "sonnerie";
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

function getCallOutcomeStyle(outcome: string) {
  const styles: Record<string, string> = {
    never_called: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200",
    sonnerie: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
    repondu: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
    messagerie: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300",
    sans_reponse: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
    telephone_eteint: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300",
    injoignable: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
    occupe: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300",
    refuse: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300",
    echec: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300",
  };
  return styles[outcome] ?? styles["never_called"];
}

function getFunnelStyle(stage: string) {
  const styles: Record<string, string> = {
    a_appeler: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
    contacte: "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-300",
    lien_envoye: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300",
    test_fait: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300",
    demo_planifiee: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 dark:border-fuchsia-800 dark:bg-fuchsia-950/40 dark:text-fuchsia-300",
    essai: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
    client: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
    pas_interesse: "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300",
    plus_tard: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  };
  return styles[stage] ?? styles["a_appeler"];
}

function getIntentStyle(intent: string) {
  const styles: Record<string, string> = {
    achat: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
    information: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
    reclamation: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300",
    curiosite: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300",
    demo: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300",
    rappel: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  };
  return styles[intent] ?? "border-border bg-background text-muted-foreground";
}

const FUNNEL_LABELS: Record<string, string> = {
  a_appeler: "À appeler",
  contacte: "Contacté",
  lien_envoye: "Lien envoyé",
  test_fait: "Test fait",
  demo_planifiee: "Démo planifiée",
  essai: "Essai",
  client: "Client",
  pas_interesse: "Pas intéressé",
  plus_tard: "Plus tard",
};

const KPI_STYLES: Record<string, string> = {
  total: "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/30",
  joints: "border-cyan-200 bg-cyan-50/70 dark:border-cyan-900 dark:bg-cyan-950/20",
  liens_envoyes: "border-indigo-200 bg-indigo-50/70 dark:border-indigo-900 dark:bg-indigo-950/20",
  tests_faits: "border-violet-200 bg-violet-50/70 dark:border-violet-900 dark:bg-violet-950/20",
  demos: "border-fuchsia-200 bg-fuchsia-50/70 dark:border-fuchsia-900 dark:bg-fuchsia-950/20",
  essais: "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20",
  clients: "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/20",
};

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

  // Ne déduire des besoins e-commerce (livraison, stock, SAV) que si le site vend vraiment en ligne.
  const isShop =
    /ajouter au panier|\bpanier\b|add to cart|\/cart\b|\/checkout\b|frais de port|livraison offerte|en stock|rupture de stock|cdn\.shopify|woocommerce/i.test(
      readable,
    );
  const isService =
    /devis|sur mesure|agence|prestation|accompagnement|consultant|création de sites?|développe(?:ur|ment)|application|cabinet|intervention|projet/i.test(
      readable,
    );

  const signals = [
    /grossiste|revendeur|\bb2b\b/i.test(readable) && "Clientèle professionnelle / B2B",
    isShop && /livraison|expédition/i.test(readable) && "Livraison mise en avant",
    isShop && "Prise de commandes et catalogue",
    isShop && /\bsav\b|service après-vente|retours? produits?|remboursement/i.test(readable) &&
      "SAV et retours",
    !isShop && isService && "Activité de services / projets sur mesure",
    /rendez-vous|réservation|créneau|prendre rdv|\brdv\b/i.test(readable) &&
      "Rendez-vous ou créneaux",
    /\bprix\b|tarifs?|devis/i.test(readable) && "Questions de prix ou devis",
  ].filter(Boolean) as string[];

  const callNeeds = [
    isShop && /livraison|expédition|transporteur/i.test(readable) &&
      "Répondre aux questions de livraison et de suivi",
    isShop && /produit|stock|commande/i.test(readable) &&
      "Qualifier les demandes produit, stock et commande",
    isShop && /\bsav\b|retour|remboursement|réclamation/i.test(readable) &&
      "Recueillir et orienter les demandes SAV",
    !isShop && isService &&
      "Qualifier les nouveaux projets entrants (besoin, budget, délai) sans manquer d'appel",
    /devis/i.test(readable) && "Prendre les demandes de devis et rappeler le prospect",
    !isShop && /client|support|maintenance|assistance/i.test(readable) &&
      "Filtrer les appels clients existants (suivi de projet, support) et transférer au bon interlocuteur",
    /rendez-vous|réservation|créneau|prendre rdv|\brdv\b|appel découverte/i.test(readable) &&
      "Proposer ou modifier un rendez-vous",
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

function hasOutdatedOliviaBrief(prospect: any): boolean {
  if (!prospect?.phone_pitch) return false;
  const legacyQuestion = /vous avez déjà un standard téléphonique qui répond à vos appels clients|possédez.vous déjà un standard téléphonique/i;
  return legacyQuestion.test(String(prospect.phone_pitch)) ||
    ["phone_pitch", "argument_1", "argument_2", "objection_response"].some((key) =>
      hasWeakOliviaPositioning(String(prospect[key] ?? "")),
    );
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
    [preparingId, setPreparingId] = useState<string | null>(null),
    [briefFeedback, setBriefFeedback] = useState<{ id: string; ok: boolean; message: string } | null>(null),
    [searchFilter, setSearchFilter] = useState(""),
    [callOutcomeFilter, setCallOutcomeFilter] = useState(""),
    [funnelFilter, setFunnelFilter] = useState(""),
    [intentFilter, setIntentFilter] = useState(""),
    [sortFilter, setSortFilter] = useState("recent"),
    [actionResult, setActionResult] = useState<{
      ok: boolean;
      title: string;
      message: string;
    } | null>(null);
  // Synchroniser une fiche ouverte avec les données fraîches du CRM :
  // une mise à jour serveur ne doit jamais laisser un ancien brief figé à l'écran.
  useEffect(() => {
    const refreshed = query.data?.prospects;
    if (!Array.isArray(refreshed)) return;
    const newer = (current: any) => {
      if (!current?.id) return current;
      const row = refreshed.find((item: any) => item.id === current.id);
      return row && String(row.updated_at) !== String(current.updated_at) ? row : current;
    };
    setSelected(newer);
    setCallTarget(newer);
  }, [query.data]);

  const open = (p: any) => {
    setSelected(p);
    setNote(p.notes || "");
    setWebsiteDraft(p.website || "");
    setBriefFeedback(null);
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
  const regenerate = async (p: any, showDetails = true) => {
    if (!p?.id || preparingId) return;
    setPreparingId(p.id);
    setBriefFeedback(null);
    try {
      const r = await generate({ data: { id: p.id } });
      if (r.ok && r.prospect) {
        // Mise à jour directe : un refetch CRM ne doit pas masquer la réussite.
        if (showDetails) {
          setSelected(r.prospect);
          setNote(r.prospect.notes || "");
          setWebsiteDraft(r.prospect.website || "");
        }
        if (callTarget?.id === p.id) setCallTarget(r.prospect);
        const notice = "notice" in r && typeof r.notice === "string"
          ? r.notice
          : "Brief IA actualisé et enregistré pour ce prospect.";
        setBriefFeedback({ id: p.id, ok: true, message: notice });
        void query.refetch().catch(() => undefined);
      } else {
        const message = "message" in r && typeof r.message === "string"
          ? r.message
          : "Le serveur n'a pas retourné de brief mis à jour.";
        setBriefFeedback({ id: p.id, ok: false, message });
      }
    } catch (error) {
      setBriefFeedback({
        id: p.id,
        ok: false,
        message: error instanceof Error ? error.message : "Erreur pendant la préparation de l'appel.",
      });
    } finally {
      setPreparingId(null);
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
  const historyLoader = useServerFn(getProspectCallHistory);
  const generateReport = useServerFn(generateProspectAiReport);
  const [reportTarget, setReportTarget] = useState<any>(null);
  const [reportSelectedId, setReportSelectedId] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState<string | null>(null);
  const [reportError, setReportError] = useState("");
  const reportQuery = useQuery({
    queryKey: ["prospect-call-history", reportTarget?.id],
    queryFn: () => historyLoader({ data: { id: reportTarget!.id } }),
    enabled: Boolean(reportTarget),
    staleTime: 0,
  });
  const openReports = (p: any) => {
    setReportTarget(p);
    setReportSelectedId(null);
    setReportError("");
  };
  const makeReport = async (callSid: string) => {
    if (!reportTarget) return;
    setReportBusy(callSid); setReportError("");
    try {
      await generateReport({ data: { id: reportTarget.id, callSid } });
      await reportQuery.refetch();
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Génération du compte rendu impossible");
    } finally { setReportBusy(null); }
  };
  const prospects = query.data?.prospects ?? [];
  const callOutcomeCounts = useMemo(() => {
    return prospects.reduce<Record<string, number>>((acc, p: any) => {
      const outcome = getProspectCallOutcome(p);
      acc[outcome] = (acc[outcome] ?? 0) + 1;
      return acc;
    }, {});
  }, [prospects]);

  const filteredProspects = useMemo(() => {
    const needle = normalizeFilterText(searchFilter).trim();
    const result = prospects.filter((p: any) => {
      if (needle) {
        const haystack = normalizeFilterText(
          [p.company_name, p.phone, p.activity, p.city, p.website, p.contact_name, p.last_action]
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

    return result.sort((a: any, b: any) => {
      if (sortFilter === "company") {
        return String(a.company_name ?? "").localeCompare(String(b.company_name ?? ""), "fr");
      }
      if (sortFilter === "calls_desc") {
        return Number(b.call_count ?? 0) - Number(a.call_count ?? 0);
      }
      if (sortFilter === "uncalled_first") {
        const aNever = getProspectCallOutcome(a) === "never_called" ? 0 : 1;
        const bNever = getProspectCallOutcome(b) === "never_called" ? 0 : 1;
        if (aNever !== bNever) return aNever - bNever;
      }
      return new Date(b.last_call_at || b.updated_at || b.created_at || 0).getTime() -
        new Date(a.last_call_at || a.updated_at || a.created_at || 0).getTime();
    });
  }, [prospects, searchFilter, callOutcomeFilter, funnelFilter, intentFilter, sortFilter]);

  const hasActiveFilters = Boolean(
    searchFilter || callOutcomeFilter || funnelFilter || intentFilter || sortFilter !== "recent",
  );
  const organizedContext = parseProspectContext(selected?.context || selected?.notes);
  const callTargetContext = parseProspectContext(callTarget?.context || callTarget?.notes);
  const outdatedSelectedBrief = hasOutdatedOliviaBrief(selected);
  const outdatedCallBrief = hasOutdatedOliviaBrief(callTarget);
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
          <div key={key} className={`rounded-xl border p-3 ${KPI_STYLES[key ?? ""] ?? "bg-card"}`}>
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
      <div className="mt-6 overflow-hidden rounded-2xl border bg-card">
        <div className="flex flex-col gap-3 border-b bg-muted/20 p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 font-semibold">
              <Filter className="h-4 w-4 text-primary" />
              Filtres de prospection
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Isolez rapidement les prospects à appeler, relancer ou convertir.
            </p>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">
              {filteredProspects.length} résultat{filteredProspects.length > 1 ? "s" : ""}
            </span>
            <span className="text-muted-foreground">sur {prospects.length}</span>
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
                  setSortFilter("recent");
                }}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Réinitialiser
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-5">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Entreprise, téléphone, activité, ville, dernière action…"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
            />
          </div>
          <select
            className={`h-10 rounded-md border px-3 text-sm ${callOutcomeFilter ? getCallOutcomeStyle(callOutcomeFilter) : "bg-background"}`}
            value={callOutcomeFilter}
            onChange={(e) => setCallOutcomeFilter(e.target.value)}
          >
            {CALL_OUTCOME_OPTIONS.map(([value, label]) => (
              <option key={value || "all"} value={value}>{label}</option>
            ))}
          </select>
          <select
            className={`h-10 rounded-md border px-3 text-sm ${funnelFilter ? getFunnelStyle(funnelFilter) : "bg-background"}`}
            value={funnelFilter}
            onChange={(e) => setFunnelFilter(e.target.value)}
          >
            <option value="">Toutes les étapes</option>
            {Object.entries(FUNNEL_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select
            className={`h-10 rounded-md border px-3 text-sm ${intentFilter ? getIntentStyle(intentFilter) : "bg-background"}`}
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
          <select
            className="h-10 rounded-md border bg-background px-3 text-sm xl:col-start-5"
            value={sortFilter}
            onChange={(e) => setSortFilter(e.target.value)}
          >
            <option value="recent">Plus récents</option>
            <option value="uncalled_first">Jamais appelés d’abord</option>
            <option value="calls_desc">Plus appelés</option>
            <option value="company">Entreprise A → Z</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2 border-t bg-muted/10 px-4 py-3">
          {CALL_OUTCOME_OPTIONS.filter(([value]) => value).map(([value, label]) => {
            const active = callOutcomeFilter === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setCallOutcomeFilter(active ? "" : value)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition hover:-translate-y-px ${active ? getCallOutcomeStyle(value) : "bg-background text-muted-foreground hover:text-foreground"}`}
              >
                {label}
                <span className="rounded-full bg-black/5 px-1.5 py-0.5 text-[10px] dark:bg-white/10">
                  {callOutcomeCounts[value] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-3 overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[1220px] text-left text-sm">
          <thead className="bg-muted/30">
            <tr className="border-b">
              <th className="p-3">Prospect</th>
              <th className="p-3">Dernier appel</th>
              <th className="p-3">Intention</th>
              <th className="p-3">Étape commerciale</th>
              <th className="p-3">Appels</th>
              <th className="p-3">Téléphone</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredProspects.map((p: any) => (
              <tr className="border-b transition-colors hover:bg-muted/20 last:border-0" key={p.id}>
                <td className="p-3">
                  <div className="font-semibold">{p.company_name}</div>
                  <div className="mt-1 max-w-[280px] truncate text-xs text-muted-foreground">
                    {[p.activity, p.city].filter(Boolean).join(" · ") || "Activité non renseignée"}
                  </div>
                  {p.website && (
                    <a
                      className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
                      href={p.website}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Voir le site
                    </a>
                  )}
                </td>
                <td className="p-3">
                  <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getCallOutcomeStyle(getProspectCallOutcome(p))}`}>
                    {getCallOutcomeLabel(getProspectCallOutcome(p))}
                  </span>
                  <p className="mt-1 max-w-[240px] truncate text-xs text-muted-foreground" title={p.last_action || ""}>
                    {p.last_action || "Aucune action enregistrée"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                    {p.last_call_at ? new Date(p.last_call_at).toLocaleString("fr-FR") : "Jamais appelé"}
                  </p>
                </td>
                <td className="p-3">
                  <select
                    className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold ${p.intent ? getIntentStyle(p.intent) : "bg-background text-muted-foreground"}`}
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
                    className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold ${getFunnelStyle(p.funnel_stage || "a_appeler")}`}
                    value={p.funnel_stage || "a_appeler"}
                    onChange={(e) => void status(p, e.target.value)}
                  >
                    {Object.entries(FUNNEL_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </td>
                <td className="p-3">
                  <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                    {p.call_count ?? 0}
                  </span>
                </td>
                <td className="p-3">
                  <div className="font-medium">{p.phone || "—"}</div>
                  {(p.status === "do_not_call" || p.do_not_contact) && (
                    <span className="mt-1 inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                      Ne plus contacter
                    </span>
                  )}
                </td>
                <td className="p-3">
                  <div className="flex min-w-[360px] flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => open(p)}>
                    Contexte
                  </Button>
                    <Button size="sm" variant="outline" onClick={() => openReports(p)}>Appels & CR IA</Button>
                    <Button asChild size="sm" variant="outline">
                      <a href={"/superadmin/agenda?prospectId=" + encodeURIComponent(p.id)}>Créer une démo</a>
                    </Button>
                    <Button size="sm" variant="outline" disabled={preparingId !== null} onClick={() => void regenerate(p)}>
                      {preparingId === p.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {preparingId === p.id ? "Préparation…" : "Préparer l’appel IA"}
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
                  </div>
                </td>
              </tr>
            ))}
            {!query.isLoading && filteredProspects.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                  Aucun prospect ne correspond à ces filtres.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Dialog open={Boolean(reportTarget)} onOpenChange={(open) => { if (!open) { setReportTarget(null); setReportSelectedId(null); setReportError(""); } }}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Historique des appels et comptes rendus IA — {reportTarget?.company_name}</DialogTitle>
            <DialogDescription>Conversations réellement enregistrées par Olivia. Un compte rendu n'est créé qu'à partir d'une transcription existante.</DialogDescription>
          </DialogHeader>
          {reportQuery.isLoading && <p className="text-sm">Chargement des appels…</p>}
          {reportQuery.error && <p role="alert" className="text-sm text-destructive">Historique indisponible : {String(reportQuery.error)}</p>}
          {reportError && <p role="alert" className="text-sm text-destructive">{reportError}</p>}
          {reportQuery.data?.calls.length === 0 && <p className="text-sm text-muted-foreground">Aucun appel enregistré pour ce prospect.</p>}
          <div className="space-y-3">
            {reportQuery.data?.calls.map((call: any) => {
              const expanded = reportSelectedId === call.callSid || (!reportSelectedId && reportQuery.data?.calls[0]?.callSid === call.callSid);
              return <div key={call.callSid} className="rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="font-semibold">{call.startedAt ? new Date(call.startedAt).toLocaleString("fr-FR") : "Date inconnue"} · {call.status}</p>
                    <p className="text-xs text-muted-foreground">{call.durationSeconds != null ? call.durationSeconds + " s" : "Durée non confirmée"} · {call.transcript.length} messages</p></div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setReportSelectedId(expanded ? "__none__" : call.callSid)}>{expanded ? "Masquer" : "Voir transcription"}</Button>
                    <Button size="sm" onClick={() => { setReportSelectedId(call.callSid); void makeReport(call.callSid); }} disabled={reportBusy !== null || call.transcript.length === 0}>
                      {reportBusy === call.callSid ? "Génération…" : call.aiReport ? "Voir CR IA" : "Générer CR IA"}
                    </Button>
                  </div>
                </div>
                {expanded && <div className="mt-3 space-y-3">
                  {call.technicalSummary && <p className="rounded-md bg-muted p-2 text-xs">État téléphonique : {call.technicalSummary}</p>}
                  {call.aiReport && <section className="rounded-md border bg-muted/30 p-3"><h3 className="font-semibold">Compte rendu IA</h3><p className="mt-2 whitespace-pre-wrap text-sm">{call.aiReport}</p></section>}
                  <section className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3">
                    <h3 className="font-semibold">Transcription de l'appel</h3>
                    {call.transcript.length === 0 ? <p className="text-sm text-muted-foreground">Aucune transcription disponible.</p> : call.transcript.map((line: any, index: number) =>
                      <div key={index} className="text-sm"><strong>{line.role === "assistant" ? "Olivia" : "Prospect"} :</strong> {line.content}</div>)}
                  </section>
                </div>}
              </div>;
            })}
          </div>
        </DialogContent>
      </Dialog>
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
              <section className="rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">Brief IA de l'appel</h3>
                  <Button type="button" size="sm" disabled={preparingId !== null} onClick={() => void regenerate(selected)}>
                    {preparingId === selected.id ? "Préparation…" : selected.phone_pitch ? "Actualiser le brief" : "Préparer le brief"}
                  </Button>
                </div>
                {briefFeedback?.id === selected.id && (
                  <p role="status" aria-live="polite" className={`mt-3 rounded-md border p-3 text-sm ${briefFeedback.ok ? "border-emerald-300/60 bg-emerald-50/50 text-emerald-900 dark:bg-emerald-950/20 dark:text-emerald-200" : "border-red-300/60 bg-red-50/50 text-red-900 dark:bg-red-950/20 dark:text-red-200"}`}>
                    {briefFeedback.ok ? "✓ " : "Erreur : "}{briefFeedback.message}
                  </p>
                )}
                {outdatedSelectedBrief && (
                  <p className="mt-3 rounded-md border border-amber-300/50 bg-amber-50/50 p-3 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                    Ancien brief obsolète : il présente Allô Client comme un simple renfort. Olivia ne reprend plus ce discours. Cliquez sur « Actualiser le brief » pour créer une version centrée sur l'autonomie du standard.
                  </p>
                )}
                {selected.phone_pitch && !outdatedSelectedBrief ? (
                  <div className="mt-3 space-y-3 text-sm">
                    <div><p className="text-xs font-semibold text-muted-foreground">Après permission</p><p className="mt-1 whitespace-pre-wrap">{selected.phone_pitch}</p></div>
                    {selected.argument_1 && <div><p className="text-xs font-semibold text-muted-foreground">Valeur métier à confirmer</p><p className="mt-1 whitespace-pre-wrap">{selected.argument_1}</p></div>}
                    {selected.likely_objection && <div><p className="text-xs font-semibold text-muted-foreground">Objection éventuelle</p><p className="mt-1 whitespace-pre-wrap">{selected.likely_objection}</p></div>}
                    {selected.objection_response && <div><p className="text-xs font-semibold text-muted-foreground">Réponse adaptée</p><p className="mt-1 whitespace-pre-wrap">{selected.objection_response}</p></div>}
                  </div>
                ) : <p className="mt-2 text-sm text-muted-foreground">Cliquez sur Préparer le brief pour utiliser les compétences IA sur ce prospect.</p>}
              </section>
              <div>
                <div className="mb-3"><Button asChild size="sm" variant="outline">
                  <a href={"/superadmin/agenda?prospectId=" + encodeURIComponent(selected.id)}>Créer un rendez-vous avec Ben</a>
                </Button></div>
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
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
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
          <div className="space-y-3 rounded-xl border bg-muted/30 p-3 text-sm">
            <p className="text-xs text-muted-foreground">Olivia utilise les compétences commerciales communes, puis personnalise la conversation avec la fiche unique de ce prospect.</p>
            {callTarget && (
              <section className="space-y-2 border-t pt-3">
                <p className="font-semibold">Contexte de {callTarget.company_name}</p>
                <p><span className="text-muted-foreground">Activité : </span>{callTarget.activity || "Non renseignée"}</p>
                {callTarget.website && <p className="break-all text-xs"><span className="text-muted-foreground">Site : </span>{callTarget.website}</p>}
                <p className="text-xs text-muted-foreground">
                  {callTargetContext.sources.length > 0
                    ? "Sources : site officiel analysé, complété par la fiche CRM."
                    : "Sources : fiche CRM uniquement. Aucun contenu du site vérifié."}
                </p>
                {callTargetContext.summary && (
                  <p className="rounded-md border bg-background p-2 text-xs">{callTargetContext.summary.slice(0, 360)}</p>
                )}
                {callTargetContext.signals.length > 0 && (
                  <p className="text-xs"><span className="text-muted-foreground">Points d’attention : </span>{callTargetContext.signals.slice(0, 3).join(" · ")}</p>
                )}
              </section>
            )}
            {callTarget?.phone_pitch && !outdatedCallBrief ? (
              <div className="space-y-2 border-t pt-3">
                <p className="text-xs font-semibold">Brief IA personnalisé (indicatif, non récité)</p>
                <p className="whitespace-pre-wrap text-xs">{callTarget.phone_pitch}</p>
                {callTarget.argument_1 && <p className="text-xs"><span className="font-semibold">Argument métier : </span>{callTarget.argument_1}</p>}
                {callTarget.likely_objection && <p className="text-xs"><span className="font-semibold">Objection possible : </span>{callTarget.likely_objection}</p>}
                {callTarget.objection_response && <p className="text-xs"><span className="font-semibold">Réponse préparée : </span>{callTarget.objection_response}</p>}
              </div>
            ) : (
              <p className="border-t pt-3 text-xs text-muted-foreground">
                {outdatedCallBrief ? "Ancien brief obsolète : il ne reflète pas le standard IA autonome. Actualisez-le avant de lancer l’appel." : "Aucun brief IA préparé. Actualisez pour générer une approche adaptée à cette entreprise."}
              </p>
            )}
            {callTarget && <Button type="button" size="sm" variant="outline" disabled={Boolean(preparingId) || Boolean(callingId)}
              onClick={() => void regenerate(callTarget, false)}>
              {preparingId === callTarget.id ? "Préparation…" : "Actualiser le brief"}
            </Button>}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={Boolean(callingId)}
              onClick={() => setCallTarget(null)}
            >
              Annuler
            </Button>
            <Button disabled={Boolean(callingId) || Boolean(preparingId)} onClick={() => void launchCall()}>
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
