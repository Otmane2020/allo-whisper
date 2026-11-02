import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleStop,
  Columns3,
  CreditCard,
  History,
  LayoutDashboard,
  List,
  LogOut,
  Megaphone,
  Pause,
  Phone,
  PhoneCall,
  Play,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Tag,
  Target,
  TrendingUp,
  Upload,
  UsersRound,
  WandSparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/logo-mark";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  addProspectionNote,
  addProspectionProspect,
  bulkUpdateProspectionProspects,
  completeProspectionTask,
  getProspectionDashboard,
  getProspectionProspectDetail,
  getProspectionWorkspace,
  importProspectionProspects,
  listProspectionCalls,
  listProspectionCampaigns,
  listProspectionImports,
  listProspectionProspects,
  listProspectionTasks,
  requestProspectionNumber,
  saveProspectionCampaign,
  saveProspectionTask,
  saveProspectionWorkspace,
  setProspectionCampaignAudience,
  updateProspectionCampaignStatus,
  updateProspectionProspect,
  updateProspectionProspectStatus,
} from "@/lib/prospection.functions";
import { getProspectionBilling } from "@/lib/prospection-billing.functions";
import { submitProspectionQuote } from "@/lib/quote.functions";
import { getCustomerAccess } from "@/lib/customer-access.functions";
import { PendingOfferPanel } from "@/components/dashboard/pending-offer-panel";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prospection")({
  head: () => ({ meta: [
    { title: "Prospection commerciale | AlloClient" },
    { name: "description", content: "Gérez vos prospects, campagnes et appels commerciaux AlloClient." },
    { property: "og:title", content: "Prospection commerciale | AlloClient" },
    { property: "og:description", content: "Votre espace de prospection et de suivi des appels AlloClient." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: ProspectionApp,
});

type Tab = "dashboard" | "prospects" | "campaigns" | "calls" | "tasks" | "number" | "billing" | "settings";
type ProspectStatus = "new" | "queued" | "called" | "callback" | "qualified" | "meeting" | "won" | "lost" | "do_not_call";

type Prospect = {
  id: string;
  company_name: string;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  activity?: string | null;
  source?: string | null;
  status: ProspectStatus;
  tags?: string[] | null;
  score?: number | null;
  priority?: string | null;
  notes?: string | null;
  last_call_at?: string | null;
  next_action_at?: string | null;
  created_at: string;
};

const nav = [
  ["dashboard", "Vue d’ensemble", LayoutDashboard],
  ["prospects", "Prospects", UsersRound],
  ["campaigns", "Campagnes", Megaphone],
  ["calls", "Appels", History],
  ["tasks", "Tâches & rappels", CalendarClock],
  ["number", "Numéro & ligne", Phone],
  ["billing", "Offre & devis", CreditCard],
  ["settings", "Réglages IA", Settings2],
] as const;

const statusLabels: Record<ProspectStatus, string> = {
  new: "Nouveau",
  queued: "À appeler",
  called: "Contacté",
  callback: "À rappeler",
  qualified: "Qualifié",
  meeting: "RDV",
  won: "Gagné",
  lost: "Perdu",
  do_not_call: "Ne plus appeler",
};

const pipelineStatuses: ProspectStatus[] = ["new", "queued", "called", "callback", "qualified", "meeting", "won"];

function ProspectionApp() {
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const loadWorkspace = useServerFn(getProspectionWorkspace);
  const saveWorkspace = useServerFn(saveProspectionWorkspace);
  const loadAccess = useServerFn(getCustomerAccess);
  const access = useQuery({ queryKey: ["customer-access", user?.id], queryFn: () => loadAccess({}), enabled: Boolean(session), refetchInterval: 30000 });
  const [tab, setTab] = useState<Tab>("dashboard");
  const [workspaceState, setWorkspaceState] = useState<any>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);

  const refreshWorkspace = async () => {
    try {
      setWorkspaceState(await loadWorkspace());
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setLoadingWorkspace(false);
    }
  };

  useEffect(() => {
    if (!loading && !session) void navigate({ to: "/auth" });
    if (session) void refreshWorkspace();
  }, [loading, session]);

  if (loading || loadingWorkspace || !session) {
    return <div className="grid min-h-screen place-items-center bg-slate-50 text-sm text-slate-500">Ouverture de Prospection…</div>;
  }

  if (!workspaceState?.workspace) {
    return <ProspectionOnboarding onDone={refreshWorkspace} saveWorkspace={saveWorkspace} />;
  }

  if (access.isPending) return <div className="grid min-h-screen place-items-center bg-slate-50 text-sm text-slate-500">Vérification de votre dossier Prospection…</div>;
  if (!access.data || access.isError) return <div className="mx-auto max-w-xl p-8 text-sm text-slate-600">Impossible de vérifier votre accès. Actualisez la page.</div>;
  if (!access.data.prospectionEnabled) return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link to="/" className="inline-flex items-center gap-3 font-display text-xl font-bold"><LogoMark className="h-9 w-9" /> AlloClient</Link>
        <div className="rounded-3xl border bg-white p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Prospection · Accès réservé</p>
          <h1 className="mt-3 font-display text-3xl font-bold">Votre espace sera ouvert après validation du devis</h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-600">Vous pouvez transmettre ou préciser votre demande ci-dessous. Les campagnes, appels, contacts et outils de prospection restent désactivés avant acceptation par notre équipe.</p>
        </div>
        <div className="rounded-2xl border bg-white p-6"><PendingOfferPanel module="prospection" /></div>
        {access.data.prospectionStatus !== "quoted" && <BillingPanel workspace={workspaceState.workspace} />}
        <Button variant="outline" onClick={async () => { await supabase.auth.signOut(); void navigate({ to: "/auth" }); }}>Se déconnecter</Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f6f8] lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-slate-950 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="border-b border-white/10 p-5">
          <Link to="/" className="flex items-center gap-3">
            <LogoMark className="h-9 w-9" />
            <div>
              <p className="font-display text-lg font-bold">AlloClient</p>
              <p className="text-xs text-white/50">Prospection commerciale</p>
            </div>
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {nav.map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition",
                tab === key ? "bg-white text-slate-950 shadow-sm" : "text-white/65 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>
        <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="mb-3 flex items-center justify-between">
            <span className="rounded-full bg-emerald-400/15 px-2 py-1 text-[10px] font-bold uppercase text-emerald-300">Produit autonome</span>
          </div>
          <p className="truncate text-xs text-white/50">{user?.email}</p>
          <button
            className="mt-3 flex items-center gap-2 text-xs font-semibold text-white/70 hover:text-white"
            onClick={async () => {
              await supabase.auth.signOut();
              void navigate({ to: "/auth" });
            }}
          >
            <LogOut className="h-4 w-4" /> Se déconnecter
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700">Prospection</span>
                <span className="text-xs text-slate-400">CRM + agent commercial IA</span>
              </div>
              <h1 className="mt-1 font-display text-xl font-bold text-slate-950">{workspaceState.workspace.company_name}</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setTab("prospects")}><Plus className="mr-2 h-4 w-4" /> Prospect</Button>
              <Button size="sm" onClick={() => setTab("campaigns")}><PhoneCall className="mr-2 h-4 w-4" /> Nouvelle campagne</Button>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
          <div className="mb-5 flex gap-2 overflow-x-auto lg:hidden">
            {nav.map(([key, label]) => (
              <button key={key} onClick={() => setTab(key)} className={cn("whitespace-nowrap rounded-full border px-3 py-2 text-xs font-semibold", tab === key ? "border-slate-950 bg-slate-950 text-white" : "bg-white")}>
                {label}
              </button>
            ))}
          </div>
          {tab === "dashboard" && <DashboardPanel onNavigate={setTab} />}
          {tab === "prospects" && <ProspectsPanel />}
          {tab === "campaigns" && <CampaignsPanel />}
          {tab === "calls" && <CallsPanel />}
          {tab === "tasks" && <TasksPanel />}
          {tab === "number" && <NumberPanel current={workspaceState.number} subscription={workspaceState.subscription} workspace={workspaceState.workspace} onSaved={refreshWorkspace} />}
          {tab === "billing" && <BillingPanel workspace={workspaceState.workspace} />}
          {tab === "settings" && <SettingsPanel workspace={workspaceState.workspace} onSaved={refreshWorkspace} />}
        </div>
      </main>
    </div>
  );
}

function ProspectionOnboarding({ onDone, saveWorkspace }: { onDone: () => Promise<void>; saveWorkspace: any }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ companyName: "", website: "", industry: "", agentName: "Olivia", agentPrompt: "" });
  const [saving, setSaving] = useState(false);
  const update = (key: string, value: string) => setForm((x) => ({ ...x, [key]: value }));
  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <Link to="/" className="mb-10 inline-flex items-center gap-3"><LogoMark className="h-10 w-10" /><span className="font-display text-xl font-bold">AlloClient Prospection</span></Link>
        <div className="grid gap-8 lg:grid-cols-[1fr_.8fr]">
          <div>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">Étape {step}/3</span>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Votre équipe commerciale IA, de la liste au rendez-vous.</h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/60">Importez vos prospects, orchestrez vos campagnes, suivez chaque appel et gardez un pipeline propre dans un espace totalement séparé de votre Standard téléphonique.</p>
          </div>
          <div className="rounded-[28px] bg-white p-6 text-slate-950 shadow-2xl">
            {step === 1 && <div className="space-y-4"><h2 className="font-display text-2xl font-bold">Votre activité</h2><Field label="Nom de l’entreprise" value={form.companyName} onChange={(v) => update("companyName", v)} /><Field label="Site web" value={form.website} onChange={(v) => update("website", v)} placeholder="https://..." /><Field label="Secteur" value={form.industry} onChange={(v) => update("industry", v)} placeholder="Immobilier, e-commerce, services…" /><Button className="w-full" disabled={form.companyName.trim().length < 2} onClick={() => setStep(2)}>Continuer <ChevronRight className="ml-2 h-4 w-4" /></Button></div>}
            {step === 2 && <div className="space-y-4"><h2 className="font-display text-2xl font-bold">Votre commerciale IA</h2><Field label="Prénom de l’agent" value={form.agentName} onChange={(v) => update("agentName", v)} /><label className="block text-sm font-semibold">Consignes commerciales<textarea className="mt-2 min-h-32 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-slate-950" value={form.agentPrompt} onChange={(e) => update("agentPrompt", e.target.value)} placeholder="Ton, qualification, objections, prise de rendez-vous…" /></label><div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={() => setStep(1)}>Retour</Button><Button className="flex-1" onClick={() => setStep(3)}>Continuer</Button></div></div>}
            {step === 3 && <div className="space-y-5"><div className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><WandSparkles /></div><div><h2 className="font-display text-2xl font-bold">Votre espace est prêt</h2><p className="mt-2 text-sm leading-relaxed text-slate-500">Vous pourrez importer et segmenter vos prospects, préparer vos campagnes, demander votre numéro puis activer la facturation Prospection indépendante.</p></div><Button className="w-full" disabled={saving} onClick={async () => { setSaving(true); try { await saveWorkspace({ data: form }); await onDone(); } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); } }}>{saving ? "Création…" : "Ouvrir mon CRM Prospection"}</Button></div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardPanel({ onNavigate }: { onNavigate: (tab: Tab) => void }) {
  const fn = useServerFn(getProspectionDashboard);
  const [data, setData] = useState<any>(null);
  useEffect(() => { void fn().then(setData).catch((e) => toast.error(e.message)); }, []);

  if (!data) return <PanelSkeleton />;
  const cards = [
    ["Prospects actifs", data.prospects, UsersRound, "Base commerciale"],
    ["Appels aujourd’hui", data.callsToday, PhoneCall, `${data.calls} sur 30 jours`],
    ["Taux de contact", `${data.contactRate}%`, TrendingUp, `${data.connected} conversations`],
    ["RDV obtenus", data.meetings, Target, `${data.conversionRate}% qualifiés`],
  ] as const;
  const funnel = [
    ["Nouveaux", data.funnel.new],
    ["Contactés", data.funnel.contacted],
    ["Qualifiés", data.funnel.qualified],
    ["RDV", data.funnel.meeting],
    ["Gagnés", data.funnel.won],
  ] as const;
  const maxActivity = Math.max(1, ...data.activityByDay.map((d: any) => d.calls));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-semibold text-slate-500">Pilotage commercial</p><h2 className="font-display text-3xl font-bold">Vue d’ensemble</h2></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => onNavigate("tasks")}><CalendarClock className="mr-2 h-4 w-4" /> Rappels</Button><Button onClick={() => onNavigate("campaigns")}><Megaphone className="mr-2 h-4 w-4" /> Lancer une campagne</Button></div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, Icon, helper]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-500">{label}</span><span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50"><Icon className="h-4 w-4 text-slate-500" /></span></div><p className="mt-3 text-3xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-400">{helper}</p></div>)}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_.8fr]">
        <section className="rounded-2xl border bg-white p-5">
          <div className="flex items-center justify-between"><div><p className="font-display text-lg font-bold">Activité des 14 derniers jours</p><p className="text-xs text-slate-500">Volume d’appels sortants</p></div><BarChart3 className="h-5 w-5 text-slate-400" /></div>
          <div className="mt-6 flex h-44 items-end gap-2">
            {data.activityByDay.map((item: any) => <div key={item.date} className="group flex min-w-0 flex-1 flex-col items-center gap-2"><span className="text-[10px] font-semibold text-slate-400 opacity-0 transition group-hover:opacity-100">{item.calls}</span><div className="w-full rounded-t-md bg-slate-900 transition-all group-hover:bg-emerald-500" style={{ height: `${Math.max(5, (item.calls / maxActivity) * 130)}px` }} /><span className="hidden text-[9px] text-slate-400 sm:block">{item.date.slice(5)}</span></div>)}
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-5">
          <p className="font-display text-lg font-bold">Entonnoir commercial</p>
          <div className="mt-5 space-y-3">
            {funnel.map(([label, value], index) => {
              const pct = data.prospects ? Math.max(6, Math.round((Number(value) / data.prospects) * 100)) : 6;
              return <div key={label}><div className="mb-1 flex justify-between text-xs"><span className="font-semibold text-slate-600">{label}</span><span className="text-slate-400">{value}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", index < 2 ? "bg-slate-900" : "bg-emerald-500")} style={{ width: `${pct}%` }} /></div></div>;
            })}
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="rounded-2xl border bg-white p-5 xl:col-span-2">
          <div className="flex items-center justify-between"><h3 className="font-display text-lg font-bold">À faire aujourd’hui</h3><Button variant="ghost" size="sm" onClick={() => onNavigate("tasks")}>Tout voir</Button></div>
          <div className="mt-4 space-y-2">
            {[...data.overdue, ...data.dueToday].slice(0, 6).map((task: any) => <div key={task.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{task.title}</p><p className="truncate text-xs text-slate-500">{task.prospection_prospects?.company_name || "Tâche commerciale"}</p></div><span className={cn("rounded-full px-2 py-1 text-[10px] font-bold", new Date(task.due_at) < new Date() ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700")}>{new Date(task.due_at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span></div>)}
            {data.overdue.length + data.dueToday.length === 0 && <EmptyInline icon={CheckCircle2} title="Rien d’urgent" text="Aucun rappel prévu ou en retard aujourd’hui." />}
          </div>
        </section>
        <section className="rounded-2xl bg-slate-950 p-5 text-white">
          <Sparkles className="h-5 w-5 text-emerald-300" />
          <h3 className="mt-4 font-display text-lg font-bold">Hygiène CRM</h3>
          <div className="mt-4 space-y-3 text-sm">
            <AlertLine count={data.dataQuality.withoutPhone} text="prospects sans téléphone" onClick={() => onNavigate("prospects")} />
            <AlertLine count={data.dataQuality.withoutNextAction} text="prospects sans prochaine action" onClick={() => onNavigate("prospects")} />
            <AlertLine count={data.activeCampaigns} text="campagnes actives" onClick={() => onNavigate("campaigns")} tone="good" />
          </div>
        </section>
      </div>

      <section className="rounded-2xl border bg-white p-5">
        <div className="flex items-center justify-between"><div><h3 className="font-display text-lg font-bold">Campagnes récentes</h3><p className="text-xs text-slate-500">Performance sur les appels des 30 derniers jours</p></div><Button variant="ghost" size="sm" onClick={() => onNavigate("campaigns")}>Gérer</Button></div>
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead><tr className="border-b text-left text-xs uppercase tracking-wide text-slate-400"><th className="py-3">Campagne</th><th>Statut</th><th>Appels</th><th>Décrochés</th><th>Qualifiés</th><th>Taux qualif.</th></tr></thead><tbody>{data.campaignStats.map((c: any) => <tr key={c.id} className="border-b last:border-0"><td className="py-3 font-semibold">{c.name}</td><td><CampaignStatusBadge status={c.status} /></td><td>{c.calls}</td><td>{c.connected}</td><td>{c.qualified}</td><td>{c.connected ? `${Math.round((c.qualified / c.connected) * 100)}%` : "—"}</td></tr>)}</tbody></table></div>
      </section>
    </div>
  );
}

function ProspectsPanel() {
  const listFn = useServerFn(listProspectionProspects);
  const addFn = useServerFn(addProspectionProspect);
  const importFn = useServerFn(importProspectionProspects);
  const statusFn = useServerFn(updateProspectionProspectStatus);
  const bulkFn = useServerFn(bulkUpdateProspectionProspects);
  const detailFn = useServerFn(getProspectionProspectDetail);
  const updateFn = useServerFn(updateProspectionProspect);
  const noteFn = useServerFn(addProspectionNote);
  const taskFn = useServerFn(saveProspectionTask);
  const importsFn = useServerFn(listProspectionImports);

  const [rows, setRows] = useState<Prospect[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [view, setView] = useState<"table" | "kanban">("table");
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [importState, setImportState] = useState<ImportState | null>(null);
  const [importHistory, setImportHistory] = useState<any[]>([]);

  const load = async () => {
    try {
      const data = await listFn();
      setRows(data as Prospect[]);
      setSelected((prev) => prev.filter((id) => data.some((row: any) => row.id === id)));
    } catch (e) { toast.error((e as Error).message); }
  };
  useEffect(() => { void load(); void importsFn().then(setImportHistory).catch(() => {}); }, []);

  const sources = useMemo(() => Array.from(new Set(rows.map((r) => r.source).filter(Boolean) as string[])), [rows]);
  const filtered = useMemo(() => rows.filter((r) => {
    const matchesQ = [r.company_name, r.contact_name, r.phone, r.email, r.activity, ...(r.tags ?? [])].join(" ").toLowerCase().includes(q.toLowerCase());
    const matchesStatus = statusFilter === "all" || r.status === statusFilter;
    const matchesSource = sourceFilter === "all" || r.source === sourceFilter;
    return matchesQ && matchesStatus && matchesSource;
  }), [rows, q, statusFilter, sourceFilter]);

  const openDetail = async (id: string) => {
    setLoadingDetail(true);
    try { setDetail(await detailFn({ data: { id } })); } catch (e) { toast.error((e as Error).message); } finally { setLoadingDetail(false); }
  };

  const runBulk = async (action: any) => {
    if (!selected.length) return;
    try {
      await bulkFn({ data: { ids: selected, action } });
      toast.success(`${selected.length} prospect(s) mis à jour`);
      setSelected([]);
      await load();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-semibold text-slate-500">CRM commercial</p><h2 className="font-display text-3xl font-bold">Prospects</h2><p className="mt-1 text-sm text-slate-500">{rows.length} contacts dans votre base · {rows.filter((r) => r.status === "do_not_call").length} exclus des appels</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setImportState(emptyImportState())}><Upload className="mr-2 h-4 w-4" /> Import CSV</Button>
          <Button onClick={() => setShowAdd(!showAdd)}><Plus className="mr-2 h-4 w-4" /> Ajouter</Button>
        </div>
      </div>

      {showAdd && <QuickAdd onSave={async (data) => { try { await addFn({ data }); toast.success("Prospect ajouté"); setShowAdd(false); await load(); } catch (e) { toast.error((e as Error).message); } }} />}

      <div className="rounded-2xl border bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border bg-slate-50 px-3"><Search className="h-4 w-4 text-slate-400" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Entreprise, contact, téléphone, tag…" className="border-0 bg-transparent shadow-none focus-visible:ring-0" /></div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 rounded-xl border bg-white px-3 text-sm"><option value="all">Tous les statuts</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="h-10 rounded-xl border bg-white px-3 text-sm"><option value="all">Toutes les sources</option>{sources.map((source) => <option key={source}>{source}</option>)}</select>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-1"><button className={cn("rounded-lg p-2", view === "table" && "bg-white shadow-sm")} onClick={() => setView("table")} aria-label="Vue tableau"><List className="h-4 w-4" /></button><button className={cn("rounded-lg p-2", view === "kanban" && "bg-white shadow-sm")} onClick={() => setView("kanban")} aria-label="Vue pipeline"><Columns3 className="h-4 w-4" /></button></div>
        </div>

        {selected.length > 0 && <div className="flex flex-wrap items-center gap-2 border-b bg-slate-950 px-4 py-3 text-white"><span className="mr-2 text-sm font-semibold">{selected.length} sélectionné(s)</span><select onChange={(e) => { if (e.target.value) void runBulk({ type: "status", status: e.target.value }); e.currentTarget.value = ""; }} defaultValue="" className="h-8 rounded-lg border border-white/15 bg-white/10 px-2 text-xs"><option value="" className="text-slate-900">Changer le statut…</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value} className="text-slate-900">{label}</option>)}</select><Button size="sm" variant="secondary" onClick={() => { const tag = window.prompt("Tag à ajouter"); if (tag?.trim()) void runBulk({ type: "tag", tag: tag.trim() }); }}><Tag className="mr-1 h-3.5 w-3.5" /> Tag</Button><Button size="sm" variant="secondary" onClick={() => void runBulk({ type: "archive" })}>Archiver</Button><button className="ml-auto text-xs text-white/60 hover:text-white" onClick={() => setSelected([])}>Annuler</button></div>}

        {view === "table" ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-sm"><thead><tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><th className="w-10 px-4 py-3"><input type="checkbox" checked={filtered.length > 0 && filtered.every((r) => selected.includes(r.id))} onChange={(e) => setSelected(e.target.checked ? filtered.map((r) => r.id) : [])} /></th><th className="px-3 py-3">Entreprise / contact</th><th className="px-3 py-3">Coordonnées</th><th className="px-3 py-3">Statut</th><th className="px-3 py-3">Score</th><th className="px-3 py-3">Tags</th><th className="px-3 py-3">Prochaine action</th><th className="px-3 py-3">Source</th></tr></thead><tbody>{filtered.map((r) => <tr key={r.id} className="cursor-pointer border-b transition hover:bg-slate-50 last:border-0" onClick={() => void openDetail(r.id)}><td className="px-4 py-3" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.includes(r.id)} onChange={(e) => setSelected((prev) => e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id))} /></td><td className="px-3 py-3"><p className="font-semibold text-slate-900">{r.company_name}</p><p className="text-xs text-slate-500">{r.contact_name || r.activity || "—"}</p></td><td className="px-3 py-3"><p className="font-mono text-xs">{r.phone || "—"}</p><p className="text-xs text-slate-400">{r.email || ""}</p></td><td className="px-3 py-3" onClick={(e) => e.stopPropagation()}><select value={r.status} onChange={async (e) => { try { await statusFn({ data: { id: r.id, status: e.target.value as ProspectStatus } }); await load(); } catch (err) { toast.error((err as Error).message); } }} className="rounded-lg border bg-white px-2 py-1.5 text-xs font-semibold"><option value="new">Nouveau</option><option value="queued">À appeler</option><option value="called">Contacté</option><option value="callback">À rappeler</option><option value="qualified">Qualifié</option><option value="meeting">RDV</option><option value="won">Gagné</option><option value="lost">Perdu</option><option value="do_not_call">Ne plus appeler</option></select></td><td className="px-3 py-3"><ScoreBadge score={r.score ?? 0} priority={r.priority ?? null} /></td><td className="px-3 py-3"><div className="flex max-w-48 flex-wrap gap-1">{(r.tags ?? []).slice(0, 3).map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{tag}</span>)}{(r.tags?.length ?? 0) > 3 && <span className="text-[10px] text-slate-400">+{(r.tags?.length ?? 0) - 3}</span>}</div></td><td className="px-3 py-3 text-xs text-slate-500">{r.next_action_at ? new Date(r.next_action_at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "À planifier"}</td><td className="px-3 py-3 text-xs text-slate-500">{r.source || "—"}</td></tr>)}</tbody></table>{filtered.length === 0 && <EmptyBlock icon={UsersRound} title="Aucun prospect" text="Modifiez les filtres ou ajoutez vos premiers prospects." />}</div>
        ) : (
          <div className="overflow-x-auto p-4"><div className="grid min-w-[1200px] grid-cols-7 gap-3">{pipelineStatuses.map((status) => { const items = filtered.filter((r) => r.status === status); return <div key={status} className="rounded-xl bg-slate-50 p-3"><div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold text-slate-700">{statusLabels[status]}</span><span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-400">{items.length}</span></div><div className="space-y-2">{items.slice(0, 50).map((r) => <button key={r.id} onClick={() => void openDetail(r.id)} className="w-full rounded-xl border bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow"><p className="truncate text-sm font-semibold">{r.company_name}</p><p className="mt-1 truncate text-xs text-slate-500">{r.contact_name || r.activity || "Sans contact"}</p><div className="mt-3 flex items-center justify-between"><ScoreBadge score={r.score ?? 0} priority={r.priority ?? null} compact /><span className="text-[10px] text-slate-400">{r.source}</span></div></button>)}</div></div>; })}</div></div>
        )}
      </div>

      {importHistory.length > 0 && <div className="rounded-2xl border bg-white p-4"><div className="flex items-center justify-between"><div><h3 className="font-display font-bold">Derniers imports</h3><p className="text-xs text-slate-500">Traçabilité des fichiers CSV</p></div></div><div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{importHistory.slice(0, 6).map((job) => <div key={job.id} className="rounded-xl bg-slate-50 p-3"><p className="truncate text-sm font-semibold">{job.file_name}</p><p className="mt-1 text-xs text-slate-500">{job.imported_rows} ajoutés · {job.updated_rows} mis à jour · {job.duplicate_rows} doublons · {job.invalid_rows} invalides</p></div>)}</div></div>}

      {detail && <ProspectDrawer detail={detail} onClose={() => setDetail(null)} onRefresh={async () => { await load(); await openDetail(detail.prospect.id); }} updateFn={updateFn} noteFn={noteFn} taskFn={taskFn} />}
      {loadingDetail && <div className="fixed inset-0 z-40 grid place-items-center bg-slate-950/20 backdrop-blur-[1px]"><div className="rounded-xl bg-white px-4 py-3 text-sm shadow-xl">Chargement du prospect…</div></div>}
      {importState && <ImportWizard state={importState} setState={setImportState} onClose={() => setImportState(null)} onImport={async (payload) => { try { const result = await importFn({ data: payload }); toast.success(`${result.imported} ajoutés · ${result.updated} mis à jour · ${result.duplicates} doublons`); setImportState(null); await load(); setImportHistory(await importsFn()); } catch (e) { toast.error((e as Error).message); } }} />}
    </div>
  );
}

function ProspectDrawer({ detail, onClose, onRefresh, updateFn, noteFn, taskFn }: { detail: any; onClose: () => void; onRefresh: () => Promise<void>; updateFn: any; noteFn: any; taskFn: any }) {
  const p = detail.prospect as Prospect;
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [form, setForm] = useState({ companyName: p.company_name || "", contactName: p.contact_name || "", phone: p.phone || "", email: p.email || "", website: p.website || "", activity: p.activity || "", status: p.status, tags: p.tags ?? [], score: p.score ?? 0, priority: (p.priority as "low" | "normal" | "high" | "urgent") || "normal", notes: p.notes || "", nextActionAt: p.next_action_at || null });
  const [tagText, setTagText] = useState("");
  const [task, setTask] = useState({ title: `Rappeler ${p.contact_name || p.company_name}`, type: "call", dueAt: localDateInput(new Date(Date.now() + 24 * 60 * 60 * 1000)), note: "" });
  const [showTask, setShowTask] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30 backdrop-blur-[1px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="h-full w-full max-w-2xl overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white/95 px-5 py-4 backdrop-blur"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Fiche prospect</p><h3 className="font-display text-xl font-bold">{p.company_name}</h3></div><button className="grid h-9 w-9 place-items-center rounded-full hover:bg-slate-100" onClick={onClose}><X className="h-5 w-5" /></button></div>
        <div className="space-y-6 p-5">
          <div className="flex flex-wrap gap-2"><StatusBadge status={p.status} /><ScoreBadge score={p.score ?? 0} priority={p.priority ?? null} />{(p.tags ?? []).map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">#{tag}</span>)}</div>
          <div className="grid gap-3 sm:grid-cols-3"><Button className="sm:col-span-1" disabled={!p.phone || p.status === "do_not_call"} onClick={() => toast.message(p.status === "do_not_call" ? "Ce prospect est exclu des appels" : "L'appel sera lancé par la passerelle Prospection configurée.")}><PhoneCall className="mr-2 h-4 w-4" /> Appeler</Button><Button variant="outline" onClick={() => setShowTask((v) => !v)}><CalendarClock className="mr-2 h-4 w-4" /> Rappel</Button><Button variant="outline" onClick={() => setEditing((v) => !v)}>Modifier</Button></div>

          {showTask && <div className="rounded-2xl border bg-slate-50 p-4"><div className="grid gap-3 sm:grid-cols-2"><Field label="Objet" value={task.title} onChange={(v) => setTask({ ...task, title: v })} /><label className="block text-sm font-semibold">Type<select value={task.type} onChange={(e) => setTask({ ...task, type: e.target.value })} className="mt-2 h-10 w-full rounded-xl border bg-white px-3"><option value="call">Appel</option><option value="email">E-mail</option><option value="meeting">RDV</option><option value="other">Autre</option></select></label><label className="block text-sm font-semibold">Date / heure<Input type="datetime-local" className="mt-2" value={task.dueAt} onChange={(e) => setTask({ ...task, dueAt: e.target.value })} /></label><Field label="Note" value={task.note} onChange={(v) => setTask({ ...task, note: v })} /></div><Button className="mt-3" onClick={async () => { try { await taskFn({ data: { prospectId: p.id, type: task.type, title: task.title, note: task.note, dueAt: new Date(task.dueAt).toISOString() } }); toast.success("Rappel planifié"); setShowTask(false); await onRefresh(); } catch (e) { toast.error((e as Error).message); } }}>Planifier le rappel</Button></div>}

          {editing ? <div className="rounded-2xl border p-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="Entreprise" value={form.companyName} onChange={(v) => setForm({ ...form, companyName: v })} /><Field label="Contact" value={form.contactName} onChange={(v) => setForm({ ...form, contactName: v })} /><Field label="Téléphone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} /><Field label="E-mail" value={form.email} onChange={(v) => setForm({ ...form, email: v })} /><Field label="Site" value={form.website} onChange={(v) => setForm({ ...form, website: v })} /><Field label="Activité" value={form.activity} onChange={(v) => setForm({ ...form, activity: v })} /><label className="text-sm font-semibold">Statut<select className="mt-2 h-10 w-full rounded-xl border px-3" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProspectStatus })}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-sm font-semibold">Priorité<select className="mt-2 h-10 w-full rounded-xl border px-3" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as any })}><option value="low">Basse</option><option value="normal">Normale</option><option value="high">Haute</option><option value="urgent">Urgente</option></select></label><label className="text-sm font-semibold">Score (0–100)<Input className="mt-2" type="number" min={0} max={100} value={form.score} onChange={(e) => setForm({ ...form, score: Number(e.target.value) })} /></label><label className="text-sm font-semibold">Prochaine action<Input className="mt-2" type="datetime-local" value={form.nextActionAt ? localDateInput(new Date(form.nextActionAt)) : ""} onChange={(e) => setForm({ ...form, nextActionAt: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label></div><label className="mt-4 block text-sm font-semibold">Tags<div className="mt-2 flex gap-2"><Input value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="ex: restaurant" /><Button type="button" variant="outline" onClick={() => { if (tagText.trim()) { setForm({ ...form, tags: Array.from(new Set([...form.tags, tagText.trim()])) }); setTagText(""); } }}>Ajouter</Button></div><div className="mt-2 flex flex-wrap gap-1">{form.tags.map((tag) => <button key={tag} type="button" onClick={() => setForm({ ...form, tags: form.tags.filter((x) => x !== tag) })} className="rounded-full bg-slate-100 px-2 py-1 text-xs">{tag} ×</button>)}</div></label><label className="mt-4 block text-sm font-semibold">Notes internes<textarea className="mt-2 min-h-24 w-full rounded-xl border p-3 text-sm" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label><div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setEditing(false)}>Annuler</Button><Button onClick={async () => { try { await updateFn({ data: { id: p.id, ...form } }); toast.success("Fiche mise à jour"); setEditing(false); await onRefresh(); } catch (e) { toast.error((e as Error).message); } }}>Enregistrer</Button></div></div> : <div className="grid gap-3 rounded-2xl border bg-slate-50 p-4 sm:grid-cols-2"><Info label="Contact" value={p.contact_name || "—"} /><Info label="Téléphone" value={p.phone || "—"} /><Info label="E-mail" value={p.email || "—"} /><Info label="Activité" value={p.activity || "—"} /><Info label="Site" value={p.website || "—"} /><Info label="Source" value={p.source || "—"} /></div>}

          <section><div className="flex items-center justify-between"><h4 className="font-display text-lg font-bold">Ajouter une note</h4></div><div className="mt-2 flex gap-2"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Compte rendu, objection, information utile…" /><Button disabled={!note.trim()} onClick={async () => { try { await noteFn({ data: { prospectId: p.id, note } }); setNote(""); toast.success("Note ajoutée"); await onRefresh(); } catch (e) { toast.error((e as Error).message); } }}>Ajouter</Button></div></section>

          <section><h4 className="font-display text-lg font-bold">Historique</h4><div className="mt-3 space-y-3">{detail.events.map((event: any) => <TimelineItem key={event.id} title={event.title} detail={event.detail} date={event.created_at} />)}{detail.events.length === 0 && <EmptyInline icon={History} title="Pas encore d’activité" text="Les appels, notes et changements de statut apparaîtront ici." />}</div></section>

          {detail.calls.length > 0 && <section><h4 className="font-display text-lg font-bold">Derniers appels</h4><div className="mt-3 space-y-2">{detail.calls.slice(0, 5).map((call: any) => <div key={call.id} className="rounded-xl border p-3"><div className="flex items-center justify-between"><span className="text-sm font-semibold">{call.disposition || call.status}</span><span className="text-xs text-slate-400">{formatDuration(call.duration_seconds || 0)}</span></div>{call.summary && <p className="mt-2 text-xs leading-relaxed text-slate-500">{call.summary}</p>}</div>)}</div></section>}
        </div>
      </aside>
    </div>
  );
}

type ImportState = {
  fileName: string;
  headers: string[];
  rawRows: string[][];
  mapping: Record<string, number>;
  duplicateMode: "skip" | "update";
  step: 1 | 2 | 3;
};

function emptyImportState(): ImportState { return { fileName: "", headers: [], rawRows: [], mapping: {}, duplicateMode: "skip", step: 1 }; }

function ImportWizard({ state, setState, onClose, onImport }: { state: ImportState; setState: (value: ImportState) => void; onClose: () => void; onImport: (payload: any) => Promise<void> }) {
  const fields = [
    ["companyName", "Entreprise", ["company", "company_name", "entreprise", "societe", "société"]],
    ["contactName", "Contact", ["contact", "contact_name", "nom", "name"]],
    ["phone", "Téléphone", ["phone", "telephone", "téléphone", "tel"]],
    ["email", "E-mail", ["email", "mail"]],
    ["website", "Site web", ["website", "site", "url"]],
    ["activity", "Activité", ["activity", "activite", "activité", "industry"]],
    ["source", "Source", ["source"]],
    ["tags", "Tags", ["tags", "tag"]],
    ["notes", "Notes", ["notes", "note"]],
  ] as const;

  const pickFile = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim()).slice(0, 2001);
    if (lines.length < 2) { toast.error("Le fichier ne contient pas de données."); return; }
    const headerLine = lines[0];
    if (!headerLine) { toast.error("Le fichier ne contient pas de données."); return; }
    const delimiter = countDelimiter(headerLine, ";") >= countDelimiter(headerLine, ",") ? ";" : ",";
    const parsed = lines.map((line) => parseDelimitedLine(line, delimiter));
    const headers = (parsed[0] ?? []).map((x) => x.trim());
    const lower = headers.map((x) => x.toLowerCase());
    const mapping: Record<string, number> = {};
    for (const [key, , aliases] of fields) {
      const index = lower.findIndex((header) => aliases.includes(header as never));
      if (index >= 0) mapping[key] = index;
    }
    setState({ ...state, fileName: file.name, headers, rawRows: parsed.slice(1), mapping, step: 2 });
  };

  const mappedRows = state.rawRows.map((cols) => ({
    companyName: valueAt(cols, state.mapping["companyName"]) || "Prospect",
    contactName: valueAt(cols, state.mapping["contactName"]),
    phone: valueAt(cols, state.mapping["phone"]),
    email: valueAt(cols, state.mapping["email"]),
    website: valueAt(cols, state.mapping["website"]),
    activity: valueAt(cols, state.mapping["activity"]),
    source: valueAt(cols, state.mapping["source"]) || "csv",
    tags: valueAt(cols, state.mapping["tags"]).split(/[|,]/).map((x) => x.trim()).filter(Boolean),
    notes: valueAt(cols, state.mapping["notes"]),
    status: "new" as const,
    score: 0,
    priority: "normal" as const,
  }));
  const validRows = mappedRows.filter((row) => row.companyName && (row.phone || row.email));
  const invalidCount = mappedRows.length - validRows.length;

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4 backdrop-blur-[1px]"><div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl"><div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Import CSV · étape {state.step}/3</p><h3 className="font-display text-xl font-bold">Importer des prospects</h3></div><button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full hover:bg-slate-100"><X className="h-5 w-5" /></button></div><div className="p-6">
    {state.step === 1 && <div className="rounded-2xl border-2 border-dashed border-slate-200 p-10 text-center"><Upload className="mx-auto h-8 w-8 text-slate-400" /><h4 className="mt-3 font-display text-lg font-bold">Choisissez votre fichier CSV</h4><p className="mt-1 text-sm text-slate-500">Maximum 2 000 lignes par import. Vous pourrez vérifier et mapper les colonnes avant l’envoi.</p><label className="mt-5 inline-flex cursor-pointer items-center rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white">Sélectionner un fichier<input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) void pickFile(file); }} /></label></div>}
    {state.step === 2 && <div className="space-y-5"><div className="rounded-xl bg-slate-50 p-4"><p className="text-sm font-semibold">{state.fileName}</p><p className="text-xs text-slate-500">{state.rawRows.length} lignes détectées · associez les colonnes ci-dessous</p></div><div className="grid gap-3 md:grid-cols-3">{fields.map(([key, label]) => <label key={key} className="text-sm font-semibold">{label}<select value={state.mapping[key] ?? ""} onChange={(e) => setState({ ...state, mapping: { ...state.mapping, [key]: e.target.value === "" ? undefined : Number(e.target.value) } as any })} className="mt-2 h-10 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Ignorer</option>{state.headers.map((header, index) => <option key={`${key}-${index}`} value={index}>{header || `Colonne ${index + 1}`}</option>)}</select></label>)}</div><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[700px] text-xs"><thead><tr className="border-b bg-slate-50">{state.headers.slice(0, 8).map((header, index) => <th key={index} className="px-3 py-2 text-left">{header}</th>)}</tr></thead><tbody>{state.rawRows.slice(0, 8).map((row, rowIndex) => <tr key={rowIndex} className="border-b last:border-0">{row.slice(0, 8).map((cell, index) => <td key={index} className="max-w-48 truncate px-3 py-2">{cell}</td>)}</tr>)}</tbody></table></div><div className="flex justify-between"><Button variant="outline" onClick={() => setState(emptyImportState())}>Retour</Button><Button disabled={state.mapping["companyName"] === undefined} onClick={() => setState({ ...state, step: 3 })}>Vérifier l’import</Button></div></div>}
    {state.step === 3 && <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-3"><Metric label="Lignes détectées" value={mappedRows.length} /><Metric label="Importables" value={validRows.length} /><Metric label="Invalides" value={invalidCount} /></div><div className="rounded-2xl border p-4"><h4 className="font-display font-bold">Gestion des doublons</h4><p className="mt-1 text-sm text-slate-500">La détection se fait sur téléphone ou e-mail dans votre workspace.</p><div className="mt-3 flex gap-2"><button onClick={() => setState({ ...state, duplicateMode: "skip" })} className={cn("rounded-xl border px-4 py-3 text-left text-sm", state.duplicateMode === "skip" && "border-slate-950 bg-slate-950 text-white")}><b>Ignorer les doublons</b><br /><span className="text-xs opacity-70">Conserve la fiche existante</span></button><button onClick={() => setState({ ...state, duplicateMode: "update" })} className={cn("rounded-xl border px-4 py-3 text-left text-sm", state.duplicateMode === "update" && "border-slate-950 bg-slate-950 text-white")}><b>Mettre à jour</b><br /><span className="text-xs opacity-70">Actualise les champs détectés</span></button></div></div><div className="flex justify-between"><Button variant="outline" onClick={() => setState({ ...state, step: 2 })}>Retour</Button><Button disabled={!validRows.length} onClick={() => void onImport({ rows: validRows, fileName: state.fileName, duplicateMode: state.duplicateMode })}>Importer {validRows.length} prospects</Button></div></div>}
  </div></div></div>;
}

function CampaignsPanel() {
  const listFn = useServerFn(listProspectionCampaigns);
  const saveFn = useServerFn(saveProspectionCampaign);
  const statusFn = useServerFn(updateProspectionCampaignStatus);
  const prospectsFn = useServerFn(listProspectionProspects);
  const audienceFn = useServerFn(setProspectionCampaignAudience);
  const [rows, setRows] = useState<any[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [wizard, setWizard] = useState(false);
  const [step, setStep] = useState(1);
  const [selectedAudience, setSelectedAudience] = useState<string[]>([]);
  const [form, setForm] = useState({ name: "", objective: "Prendre un rendez-vous", script: "Bonjour {{contact}}, Olivia de chez {{company}}. Je préfère être transparente : c'est un appel de prospection. Je peux vous prendre vingt secondes pour vous expliquer pourquoi je vous contacte ?", dailyLimit: 50, status: "draft" as const, timezone: "Europe/Paris", weekdays: [1, 2, 3, 4, 5], startTime: "09:00", endTime: "18:00", retryLimit: 2, retryDelayMinutes: 1440, voicemailAction: "retry" as const, audienceFilter: {} as Record<string, unknown> });
  const load = async () => { try { setRows(await listFn()); setProspects(await prospectsFn() as Prospect[]); } catch (e) { toast.error((e as Error).message); } };
  useEffect(() => { void load(); }, []);
  const eligible = prospects.filter((p) => p.status !== "do_not_call");

  const resetWizard = () => { setWizard(false); setStep(1); setSelectedAudience([]); setForm({ name: "", objective: "Prendre un rendez-vous", script: "Bonjour {{contact}}, Olivia de chez {{company}}. Je préfère être transparente : c'est un appel de prospection. Je peux vous prendre vingt secondes pour vous expliquer pourquoi je vous contacte ?", dailyLimit: 50, status: "draft", timezone: "Europe/Paris", weekdays: [1, 2, 3, 4, 5], startTime: "09:00", endTime: "18:00", retryLimit: 2, retryDelayMinutes: 1440, voicemailAction: "retry", audienceFilter: {} }); };

  return <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-slate-500">Orchestration</p><h2 className="font-display text-3xl font-bold">Campagnes</h2><p className="mt-1 text-sm text-slate-500">Préparez l’audience, le script, les horaires et les règles de rappel avant de lancer.</p></div><Button onClick={() => setWizard(true)}><Plus className="mr-2 h-4 w-4" /> Créer une campagne</Button></div>

    {wizard && <div className="rounded-2xl border bg-white shadow-sm"><div className="flex items-center justify-between border-b p-5"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Nouvelle campagne · étape {step}/5</p><h3 className="font-display text-xl font-bold">{["Cadre", "Audience", "Script IA", "Horaires & relances", "Revue"][step - 1]}</h3></div><button onClick={resetWizard} className="rounded-full p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button></div><div className="p-5">
      {step === 1 && <div className="grid gap-4 md:grid-cols-2"><Field label="Nom de la campagne" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Restaurants Paris · Octobre" /><Field label="Objectif" value={form.objective} onChange={(v) => setForm({ ...form, objective: v })} placeholder="Obtenir un rendez-vous" /></div>}
      {step === 2 && <div><div className="mb-3 flex items-center justify-between"><div><p className="font-semibold">Sélectionnez les prospects</p><p className="text-xs text-slate-500">Les contacts “Ne plus appeler” sont automatiquement exclus.</p></div><button className="text-xs font-semibold text-slate-600" onClick={() => setSelectedAudience(selectedAudience.length === eligible.length ? [] : eligible.map((p) => p.id))}>{selectedAudience.length === eligible.length ? "Tout désélectionner" : "Tout sélectionner"}</button></div><div className="max-h-80 overflow-y-auto rounded-xl border"><div className="divide-y">{eligible.map((p) => <label key={p.id} className="flex cursor-pointer items-center gap-3 p-3 hover:bg-slate-50"><input type="checkbox" checked={selectedAudience.includes(p.id)} onChange={(e) => setSelectedAudience((prev) => e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id))} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.company_name}</p><p className="truncate text-xs text-slate-500">{p.contact_name || p.phone || p.email || "—"}</p></div><StatusBadge status={p.status} /></label>)}</div></div><p className="mt-2 text-xs text-slate-500">{selectedAudience.length} prospect(s) sélectionné(s)</p></div>}
      {step === 3 && <div className="space-y-4"><div className="grid gap-3 md:grid-cols-3">{([["RDV B2B", "Bonjour {{contact}}, Olivia de chez {{company}}. Je vous appelle au sujet de {{activity}}. Je préfère être transparente : c'est un appel de prospection. Je peux vous prendre vingt secondes ?"], ["Relance devis", "Bonjour {{contact}}, Olivia de chez {{company}}. Je vous appelle pour faire le point sur votre demande et voir si je peux vous aider à avancer simplement."], ["Qualification", "Bonjour {{contact}}, Olivia de chez {{company}}. Je vous appelle rapidement pour vérifier si notre solution peut correspondre à votre activité {{activity}}. Je peux vous poser deux questions ?"]] as [string, string][]).map(([label, script]) => <button key={label} onClick={() => setForm({ ...form, script })} className="rounded-xl border p-3 text-left text-sm hover:border-slate-950"><b>{label}</b><p className="mt-1 text-xs text-slate-500">Utiliser ce modèle</p></button>)}</div><label className="block text-sm font-semibold">Script de l’agent<textarea className="mt-2 min-h-52 w-full rounded-xl border p-3 text-sm" value={form.script} onChange={(e) => setForm({ ...form, script: e.target.value })} /></label><p className="text-xs text-slate-500">Variables disponibles : {"{{company}}"}, {"{{contact}}"}, {"{{activity}}"}. Ajoutez dans le script vos questions de qualification, objections et CTA.</p></div>}
      {step === 4 && <div className="grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold">Début<Input className="mt-2" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></label><label className="text-sm font-semibold">Fin<Input className="mt-2" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></label><label className="text-sm font-semibold">Limite quotidienne<Input className="mt-2" type="number" min={1} max={1000} value={form.dailyLimit} onChange={(e) => setForm({ ...form, dailyLimit: Number(e.target.value) })} /></label><label className="text-sm font-semibold">Tentatives max<Input className="mt-2" type="number" min={0} max={10} value={form.retryLimit} onChange={(e) => setForm({ ...form, retryLimit: Number(e.target.value) })} /></label><label className="text-sm font-semibold">Délai avant nouvelle tentative<select className="mt-2 h-10 w-full rounded-xl border px-3" value={form.retryDelayMinutes} onChange={(e) => setForm({ ...form, retryDelayMinutes: Number(e.target.value) })}><option value={60}>1 heure</option><option value={240}>4 heures</option><option value={1440}>24 heures</option><option value={2880}>48 heures</option></select></label><label className="text-sm font-semibold">Si répondeur<select className="mt-2 h-10 w-full rounded-xl border px-3" value={form.voicemailAction} onChange={(e) => setForm({ ...form, voicemailAction: e.target.value as any })}><option value="retry">Réessayer</option><option value="skip">Passer au suivant</option><option value="complete">Terminer pour ce prospect</option></select></label><div className="md:col-span-2"><p className="text-sm font-semibold">Jours autorisés</p><div className="mt-2 flex flex-wrap gap-2">{[1,2,3,4,5,6,7].map((day) => <button key={day} onClick={() => setForm({ ...form, weekdays: form.weekdays.includes(day) ? form.weekdays.filter((d) => d !== day) : [...form.weekdays, day].sort() })} className={cn("rounded-lg border px-3 py-2 text-xs font-semibold", form.weekdays.includes(day) && "border-slate-950 bg-slate-950 text-white")}>{["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"][day-1]}</button>)}</div></div></div>}
      {step === 5 && <div className="grid gap-4 md:grid-cols-2"><ReviewCard title="Campagne" lines={[form.name, form.objective]} /><ReviewCard title="Audience" lines={[`${selectedAudience.length} prospects éligibles`, "Opt-out / Ne plus appeler exclus automatiquement"]} /><ReviewCard title="Agent IA" lines={[`${form.script.length} caractères de script`, "Variables personnalisées activées"]} /><ReviewCard title="Cadence" lines={[`${form.dailyLimit} appels/jour`, `${form.startTime}–${form.endTime} · Europe/Paris`, `${form.retryLimit} relances max`]} /></div>}
      <div className="mt-6 flex justify-between"><Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>Retour</Button>{step < 5 ? <Button disabled={(step === 1 && form.name.trim().length < 2) || (step === 2 && selectedAudience.length === 0) || (step === 3 && form.script.trim().length < 20)} onClick={() => setStep((s) => Math.min(5, s + 1))}>Continuer</Button> : <Button onClick={async () => { try { await saveFn({ data: form }); const latest = await listFn(); const campaign = latest.find((c: any) => c.name === form.name); if (campaign) await audienceFn({ data: { campaignId: campaign.id, prospectIds: selectedAudience } }); toast.success("Campagne créée en brouillon"); resetWizard(); await load(); } catch (e) { toast.error((e as Error).message); } }}>Créer la campagne</Button>}</div>
    </div></div>}

    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map((c) => <div key={c.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><CampaignStatusBadge status={c.status} /><Megaphone className="h-5 w-5 text-slate-400" /></div><h3 className="mt-4 font-display text-xl font-bold">{c.name}</h3><p className="mt-2 line-clamp-2 text-sm text-slate-500">{c.objective || "Objectif commercial"}</p><div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-500"><span className="rounded-lg bg-slate-50 p-2">{c.daily_limit} appels/jour</span><span className="rounded-lg bg-slate-50 p-2">{c.retry_limit ?? 2} relances max</span></div><div className="mt-4 flex flex-wrap gap-2">{c.status === "draft" || c.status === "paused" ? <Button size="sm" onClick={async () => { try { await statusFn({ data: { id: c.id, status: "active" } }); toast.success("Campagne active"); await load(); } catch (e) { toast.error((e as Error).message); } }}><Play className="mr-1 h-3.5 w-3.5" /> {c.status === "paused" ? "Reprendre" : "Démarrer"}</Button> : null}{c.status === "active" && <Button size="sm" variant="outline" onClick={async () => { await statusFn({ data: { id: c.id, status: "paused" } }); await load(); }}><Pause className="mr-1 h-3.5 w-3.5" /> Pause</Button>}{!["completed", "draft"].includes(c.status) && <Button size="sm" variant="outline" onClick={async () => { if (!window.confirm("Terminer définitivement cette campagne ?")) return; await statusFn({ data: { id: c.id, status: "completed" } }); await load(); }}><CircleStop className="mr-1 h-3.5 w-3.5" /> Terminer</Button>}</div></div>)}{rows.length === 0 && <div className="md:col-span-2 xl:col-span-3"><EmptyBlock icon={Megaphone} title="Aucune campagne" text="Créez votre première campagne pour commencer à structurer la prospection." /></div>}</div>
  </div>;
}

function CallsPanel() {
  const fn = useServerFn(listProspectionCalls);
  const taskFn = useServerFn(saveProspectionTask);
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [resultFilter, setResultFilter] = useState("all");
  const [selectedCall, setSelectedCall] = useState<any>(null);
  useEffect(() => { void fn().then(setRows).catch((e) => toast.error(e.message)); }, []);
  const filtered = rows.filter((r) => {
    const text = [r.prospection_prospects?.company_name, r.prospection_prospects?.contact_name, r.prospection_campaigns?.name, r.status, r.disposition].join(" ").toLowerCase();
    return text.includes(q.toLowerCase()) && (resultFilter === "all" || r.disposition === resultFilter || r.status === resultFilter);
  });
  return <div className="space-y-5"><div><p className="text-sm font-semibold text-slate-500">Traçabilité</p><h2 className="font-display text-3xl font-bold">Historique des appels</h2><p className="mt-1 text-sm text-slate-500">Résultats, résumés IA, transcriptions et prochaine action.</p></div><div className="rounded-2xl border bg-white"><div className="flex flex-col gap-2 border-b p-4 sm:flex-row"><div className="flex flex-1 items-center gap-2 rounded-xl border bg-slate-50 px-3"><Search className="h-4 w-4 text-slate-400" /><Input value={q} onChange={(e) => setQ(e.target.value)} className="border-0 bg-transparent shadow-none focus-visible:ring-0" placeholder="Prospect, campagne, résultat…" /></div><select value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} className="h-10 rounded-xl border px-3 text-sm"><option value="all">Tous les résultats</option><option value="no_answer">Pas de réponse</option><option value="voicemail">Répondeur</option><option value="connected">Connecté</option><option value="qualified">Qualifié</option><option value="meeting">RDV</option><option value="refused">Refus</option><option value="do_not_call">Ne plus appeler</option><option value="failed">Échec</option></select></div><div className="divide-y">{filtered.length === 0 ? <EmptyBlock icon={History} title="Aucun appel" text="Les appels de prospection apparaîtront ici avec leur résultat." /> : filtered.map((r) => <button key={r.id} onClick={() => setSelectedCall(r)} className="grid w-full gap-2 p-4 text-left transition hover:bg-slate-50 sm:grid-cols-[1.2fr_.9fr_.7fr_.7fr] sm:items-center"><div><p className="font-semibold">{r.prospection_prospects?.company_name || "Prospect"}</p><p className="text-xs text-slate-500">{r.prospection_prospects?.contact_name || r.prospection_prospects?.phone || "—"}</p></div><div><p className="text-sm">{r.prospection_campaigns?.name || "Hors campagne"}</p><p className="text-xs text-slate-400">{r.disposition || r.status}</p></div><span className="text-sm text-slate-500">{formatDuration(r.duration_seconds || 0)}</span><span className="text-xs text-slate-400">{new Date(r.created_at).toLocaleString("fr-FR")}</span></button>)}</div></div>
    {selectedCall && <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedCall(null); }}><aside className="h-full w-full max-w-xl overflow-y-auto bg-white p-5 shadow-2xl"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase text-emerald-700">Détail appel</p><h3 className="font-display text-xl font-bold">{selectedCall.prospection_prospects?.company_name || "Prospect"}</h3></div><button onClick={() => setSelectedCall(null)}><X /></button></div><div className="mt-5 grid grid-cols-2 gap-3"><Info label="Résultat" value={selectedCall.disposition || selectedCall.status} /><Info label="Durée" value={formatDuration(selectedCall.duration_seconds || 0)} /><Info label="Campagne" value={selectedCall.prospection_campaigns?.name || "—"} /><Info label="Date" value={new Date(selectedCall.created_at).toLocaleString("fr-FR")} /></div>{selectedCall.summary && <section className="mt-5 rounded-2xl bg-slate-50 p-4"><h4 className="font-semibold">Résumé IA</h4><p className="mt-2 text-sm leading-relaxed text-slate-600">{selectedCall.summary}</p></section>}{selectedCall.transcript && <section className="mt-5"><h4 className="font-semibold">Transcription</h4><pre className="mt-2 whitespace-pre-wrap rounded-2xl border bg-slate-50 p-4 font-sans text-sm leading-relaxed text-slate-600">{selectedCall.transcript}</pre></section>}{selectedCall.recording_url && <a className="mt-4 inline-flex text-sm font-semibold underline" href={selectedCall.recording_url} target="_blank" rel="noreferrer">Écouter l’enregistrement</a>}<div className="mt-5 flex gap-2"><Button variant="outline" onClick={async () => { const due = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); await taskFn({ data: { prospectId: selectedCall.prospect_id, callId: selectedCall.id, type: "call", title: "Rappeler après l'appel", note: selectedCall.summary || "", dueAt: due } }); toast.success("Rappel créé pour demain"); }}>Programmer un rappel</Button></div></aside></div>}
  </div>;
}

function TasksPanel() {
  const listFn = useServerFn(listProspectionTasks);
  const completeFn = useServerFn(completeProspectionTask);
  const saveFn = useServerFn(saveProspectionTask);
  const [rows, setRows] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: "", type: "call", dueAt: localDateInput(new Date(Date.now() + 60 * 60 * 1000)), note: "" });
  const load = () => listFn().then(setRows).catch((e) => toast.error(e.message));
  useEffect(() => { void load(); }, []);
  const now = new Date();
  const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
  const groups = [
    ["En retard", rows.filter((r) => r.status !== "completed" && new Date(r.due_at) < now)],
    ["Aujourd’hui", rows.filter((r) => r.status !== "completed" && new Date(r.due_at) >= now && new Date(r.due_at) <= todayEnd)],
    ["À venir", rows.filter((r) => r.status !== "completed" && new Date(r.due_at) > todayEnd)],
    ["Terminées", rows.filter((r) => r.status === "completed")],
  ] as const;
  return <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-slate-500">Suivi commercial</p><h2 className="font-display text-3xl font-bold">Tâches & rappels</h2><p className="mt-1 text-sm text-slate-500">Ne laissez aucun prospect qualifié sans prochaine action.</p></div><Button onClick={() => setShowAdd((v) => !v)}><Plus className="mr-2 h-4 w-4" /> Nouvelle tâche</Button></div>{showAdd && <div className="rounded-2xl border bg-white p-5"><div className="grid gap-4 md:grid-cols-4"><Field label="Objet" value={form.title} onChange={(v) => setForm({ ...form, title: v })} /><label className="text-sm font-semibold">Type<select className="mt-2 h-10 w-full rounded-xl border px-3" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="call">Appel</option><option value="email">E-mail</option><option value="meeting">RDV</option><option value="other">Autre</option></select></label><label className="text-sm font-semibold">Échéance<Input className="mt-2" type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} /></label><Field label="Note" value={form.note} onChange={(v) => setForm({ ...form, note: v })} /></div><Button className="mt-4" disabled={!form.title.trim()} onClick={async () => { try { await saveFn({ data: { type: form.type, title: form.title, note: form.note, dueAt: new Date(form.dueAt).toISOString() } }); toast.success("Tâche créée"); setShowAdd(false); await load(); } catch (e) { toast.error((e as Error).message); } }}>Enregistrer</Button></div>}<div className="grid gap-4 xl:grid-cols-2">{groups.map(([label, items]) => <section key={label} className="rounded-2xl border bg-white p-5"><div className="flex items-center justify-between"><h3 className="font-display text-lg font-bold">{label}</h3><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-500">{items.length}</span></div><div className="mt-4 space-y-2">{items.slice(0, 30).map((task) => <div key={task.id} className="flex items-start gap-3 rounded-xl border p-3"><button className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border", task.status === "completed" && "border-emerald-500 bg-emerald-500 text-white")} onClick={async () => { await completeFn({ data: { id: task.id, completed: task.status !== "completed" } }); await load(); }}>{task.status === "completed" && <Check className="h-3 w-3" />}</button><div className="min-w-0 flex-1"><p className={cn("text-sm font-semibold", task.status === "completed" && "text-slate-400 line-through")}>{task.title}</p><p className="text-xs text-slate-500">{task.prospection_prospects?.company_name || task.type} · {new Date(task.due_at).toLocaleString("fr-FR")}</p>{task.note && <p className="mt-1 text-xs text-slate-400">{task.note}</p>}</div></div>)}{items.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Aucune tâche</p>}</div></section>)}</div></div>;
}

function NumberPanel({ current, subscription, workspace, onSaved }: { current: any; subscription: any; workspace: any; onSaved: () => Promise<void> }) {
  const fn = useServerFn(requestProspectionNumber);
  const [mode, setMode] = useState<"new_number" | "existing_number">(current?.mode || "new_number");
  const [prefix, setPrefix] = useState(current?.requested_prefix || "01");
  const [number, setNumber] = useState(current?.public_number || "");
  const checklist = [
    ["Abonnement Prospection actif", ["active", "trialing"].includes(subscription?.status)],
    ["Numéro sortant validé", ["active", "ready", "provisioned"].includes(current?.status)],
    ["Agent commercial configuré", Boolean(workspace?.agent_name)],
    ["Entreprise configurée", Boolean(workspace?.company_name)],
  ] as const;
  return <div className="space-y-5"><div><p className="text-sm font-semibold text-slate-500">Téléphonie sortante</p><h2 className="font-display text-3xl font-bold">Numéro & raccordement téléphonique</h2><p className="mt-1 max-w-3xl text-sm text-slate-500">Cette ligne appartient uniquement au produit Prospection. Elle n’écrase jamais la configuration de votre Standard téléphonique.</p></div><div className="grid gap-4 xl:grid-cols-[1.3fr_.7fr]"><div className="space-y-4"><div className="grid gap-4 md:grid-cols-2"><button onClick={() => setMode("new_number")} className={cn("rounded-2xl border bg-white p-5 text-left", mode === "new_number" && "border-slate-950 ring-2 ring-slate-950/10")}><Phone className="h-6 w-6" /><h3 className="mt-4 font-display text-lg font-bold">Nouveau numéro AlloClient</h3><p className="mt-2 text-sm text-slate-500">Un numéro dédié est provisionné pour les campagnes sortantes.</p></button><button onClick={() => setMode("existing_number")} className={cn("rounded-2xl border bg-white p-5 text-left", mode === "existing_number" && "border-slate-950 ring-2 ring-slate-950/10")}><Building2 className="h-6 w-6" /><h3 className="mt-4 font-display text-lg font-bold">Garder mon numéro</h3><p className="mt-2 text-sm text-slate-500">Votre numéro reste public et se raccorde à la passerelle AlloClient.</p></button></div><div className="rounded-2xl border bg-white p-5"><div className="grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold">Préfixe souhaité<select className="mt-2 h-10 w-full rounded-xl border px-3" value={prefix} onChange={(e) => setPrefix(e.target.value)}>{["01", "02", "03", "04", "05", "09"].map((x) => <option key={x}>{x}</option>)}</select></label>{mode === "existing_number" && <Field label="Votre numéro actuel" value={number} onChange={setNumber} placeholder="01 23 45 67 89" />}</div>{mode === "existing_number" && <div className="mt-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-900"><b>Raccordement téléphonique :</b> après validation, configurez la redirection de la ligne concernée vers la passerelle fournie dans cet espace. Ne modifiez pas la ligne utilisée par le Standard.</div>}<Button className="mt-4" onClick={async () => { try { await fn({ data: { mode, prefix: prefix as any, currentNumber: number } }); toast.success("Demande de ligne Prospection enregistrée"); await onSaved(); } catch (e) { toast.error((e as Error).message); } }}>Enregistrer la demande</Button></div>{current && <div className="rounded-2xl border bg-white p-5"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-500">État de la ligne</p><p className="mt-1 font-semibold">{current.status}</p></div><span className={cn("h-3 w-3 rounded-full", ["active", "ready", "provisioned"].includes(current.status) ? "bg-emerald-500" : "bg-amber-400")} /></div>{current.public_number && <p className="mt-3 font-mono text-2xl font-bold">{current.public_number}</p>}</div>}</div><aside className="rounded-2xl bg-slate-950 p-5 text-white"><p className="text-xs font-bold uppercase tracking-wide text-emerald-300">Checklist activation</p><h3 className="mt-2 font-display text-lg font-bold">Prêt à prospecter ?</h3><div className="mt-5 space-y-3">{checklist.map(([label, ok]) => <div key={label} className="flex items-center gap-3"><span className={cn("grid h-6 w-6 place-items-center rounded-full", ok ? "bg-emerald-400 text-slate-950" : "bg-white/10 text-white/40")}>{ok ? <Check className="h-3.5 w-3.5" /> : <span className="text-xs">·</span>}</span><span className={cn("text-sm", ok ? "text-white" : "text-white/50")}>{label}</span></div>)}</div></aside></div></div>;
}

function BillingPanel({ workspace }: { workspace: any }) {
  const sendQuote = useServerFn(submitProspectionQuote);
  const billing = useServerFn(getProspectionBilling);
  const { user } = useAuth();
  const [state, setState] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({
    companyName: workspace?.company_name || "",
    contactEmail: user?.email || "",
    estimatedCalls: "a-definir",
    needs: "Qualification de prospects et prise de rendez-vous par téléphone",
  });
  useEffect(() => { void billing().then(setState).catch(() => {}); }, [billing]);
  const usagePct = state?.included_minutes
    ? Math.min(100, Math.round(((state.used_minutes || 0) / state.included_minutes) * 100)) : 0;
  return (
    <div className="space-y-5">
      <div><p className="text-sm font-semibold text-slate-500">Proposition personnalisée</p>
        <h2 className="font-display text-3xl font-bold">Votre offre Prospection</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Nous dimensionnons les campagnes, volumes d'appels et intégrations selon vos objectifs.
          Une proposition détaillée vous est communiquée avant tout engagement.
        </p>
      </div>
      {state?.status && <div className="rounded-2xl border bg-white p-5">
        <p className="text-sm font-semibold">Contrat existant · {state.status}</p>
        <p className="mt-1 text-sm text-slate-500">Vos conditions contractuelles existantes restent applicables.</p>
        {state.included_minutes > 0 && <div className="mt-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>{state.used_minutes || 0} min utilisées</span><span>{Math.max(0, (state.included_minutes || 0) - (state.used_minutes || 0))} min restantes</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className={cn("h-full rounded-full", usagePct > 85 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: usagePct + "%" }} />
          </div>
        </div>}
      </div>}
      <form className="max-w-3xl space-y-4 rounded-2xl border bg-white p-6 shadow-sm"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            const r = await sendQuote({ data: {
              ...form,
              estimatedCalls: form.estimatedCalls as "moins-de-100" | "100-500" | "500-2000" | "plus-de-2000" | "a-definir",
            } });
            if (r.ok) { setSent(true); toast.success(r.message); }
            else toast.error(r.message);
          } catch { toast.error("Impossible d'envoyer la demande."); }
          finally { setBusy(false); }
        }}>
        <h3 className="font-display text-xl font-bold">Demander un devis Prospection</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Entreprise
            <Input className="mt-2" required maxLength={150} value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
          </label>
          <label className="text-sm font-medium">Votre email
            <Input className="mt-2" type="email" required maxLength={200} value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
          </label>
        </div>
        <label className="block text-sm font-medium">Volume d'appels estimé par mois
          <select className="mt-2 h-11 w-full rounded-xl border bg-background px-3"
            value={form.estimatedCalls} onChange={(e) => setForm({ ...form, estimatedCalls: e.target.value })}>
            <option value="a-definir">À définir ensemble</option>
            <option value="moins-de-100">Moins de 100</option>
            <option value="100-500">100 à 500</option>
            <option value="500-2000">500 à 2 000</option>
            <option value="plus-de-2000">Plus de 2 000</option>
          </select>
        </label>
        <label className="block text-sm font-medium">Objectifs et intégrations
          <textarea className="mt-2 min-h-28 w-full rounded-xl border p-3 text-sm" required minLength={4} maxLength={2000}
            value={form.needs} onChange={(e) => setForm({ ...form, needs: e.target.value })}
            placeholder="Qualification, rendez-vous, CRM, relances…" />
        </label>
        {sent && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Demande enregistrée. Notre équipe vous recontactera.</p>}
        <Button disabled={busy} type="submit">{busy ? "Enregistrement…" : "Envoyer ma demande de devis"}</Button>
        <p className="text-xs text-slate-500">Sans paiement ni engagement à ce stade.</p>
      </form>
    </div>
  );
}

function SettingsPanel({ workspace, onSaved }: { workspace: any; onSaved: () => Promise<void> }) {
  const fn = useServerFn(saveProspectionWorkspace);
  const [form, setForm] = useState({ companyName: workspace.company_name || "", website: workspace.website || "", industry: workspace.industry || "", agentName: workspace.agent_name || "Olivia", agentPrompt: workspace.agent_prompt || "" });
  const [simulation, setSimulation] = useState("");
  const templates = [{ name: "RDV B2B", prompt: "Sois directe, transparente sur la prospection, demande 20 secondes, qualifie le besoin puis propose un rendez-vous uniquement si pertinent. Traite les objections avec calme et ne force jamais." }, { name: "Relance devis", prompt: "Relance avec tact un prospect ayant reçu une proposition. Demande où il en est, identifie le blocage, réponds aux questions puis propose la prochaine étape." }, { name: "Qualification lead", prompt: "Qualifie rapidement : besoin, urgence, décideur, budget indicatif et prochaine étape. Garde un ton naturel, conversationnel et concis." }, { name: "E-commerce", prompt: "Prospecte des e-commerçants en parlant d'appels manqués, SAV, conversion et disponibilité. Adapte les exemples au site et à l'activité du prospect." }];
  return <div className="space-y-5"><div><p className="text-sm font-semibold text-slate-500">Agent commercial</p><h2 className="font-display text-3xl font-bold">Réglages IA</h2><p className="mt-1 text-sm text-slate-500">Définissez une identité claire, des limites et une méthode de qualification cohérente.</p></div><div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]"><div className="rounded-2xl border bg-white p-5"><div className="grid gap-4 md:grid-cols-2"><Field label="Entreprise" value={form.companyName} onChange={(v) => setForm({ ...form, companyName: v })} /><Field label="Site" value={form.website} onChange={(v) => setForm({ ...form, website: v })} /><Field label="Secteur" value={form.industry} onChange={(v) => setForm({ ...form, industry: v })} /><Field label="Nom de la commerciale IA" value={form.agentName} onChange={(v) => setForm({ ...form, agentName: v })} /></div><label className="mt-4 block text-sm font-semibold">Instructions commerciales<textarea className="mt-2 min-h-64 w-full rounded-xl border p-3 text-sm leading-relaxed" value={form.agentPrompt} onChange={(e) => setForm({ ...form, agentPrompt: e.target.value })} placeholder="Ton, qualification, objections, règles de fin d'appel, prise de rendez-vous…" /></label><Button className="mt-4" onClick={async () => { try { await fn({ data: form }); toast.success("Réglages Prospection enregistrés"); await onSaved(); } catch (e) { toast.error((e as Error).message); } }}>Enregistrer</Button></div><div className="space-y-4"><div className="rounded-2xl border bg-white p-5"><h3 className="font-display text-lg font-bold">Modèles de méthode</h3><div className="mt-3 space-y-2">{templates.map((template) => <button key={template.name} onClick={() => setForm({ ...form, agentPrompt: template.prompt })} className="w-full rounded-xl border p-3 text-left hover:border-slate-950"><p className="text-sm font-semibold">{template.name}</p><p className="mt-1 line-clamp-2 text-xs text-slate-500">{template.prompt}</p></button>)}</div></div><div className="rounded-2xl bg-slate-950 p-5 text-white"><Sparkles className="h-5 w-5 text-emerald-300" /><h3 className="mt-3 font-display text-lg font-bold">Tester le cadrage</h3><p className="mt-1 text-xs text-white/50">Simulation textuelle locale du type de réponse attendu. Aucun appel réel.</p><Input className="mt-4 border-white/15 bg-white/10 text-white placeholder:text-white/30" value={simulation} onChange={(e) => setSimulation(e.target.value)} placeholder="Ex: Je ne suis pas intéressé" /><div className="mt-3 rounded-xl bg-white/10 p-3 text-sm leading-relaxed text-white/75">{simulation ? `Réponse attendue de ${form.agentName} : reconnaître l'objection, rester brève, vérifier s'il y a un intérêt futur puis terminer poliment si la réponse reste négative.` : "Entrez une objection pour visualiser le comportement attendu."}</div></div></div></div></div>;
}

function QuickAdd({ onSave }: { onSave: (data: any) => Promise<void> }) {
  const [f, setF] = useState({ companyName: "", contactName: "", phone: "", email: "", website: "", activity: "", source: "manual", status: "new" as const, notes: "", tags: [] as string[], score: 0, priority: "normal" as const });
  const [tags, setTags] = useState("");
  return <div className="rounded-2xl border bg-white p-5 shadow-sm"><div className="mb-4"><h3 className="font-display text-lg font-bold">Nouveau prospect</h3><p className="text-xs text-slate-500">Le téléphone ou l’e-mail est utilisé pour détecter les doublons.</p></div><div className="grid gap-4 md:grid-cols-3"><Field label="Entreprise" value={f.companyName} onChange={(v) => setF({ ...f, companyName: v })} /><Field label="Contact" value={f.contactName} onChange={(v) => setF({ ...f, contactName: v })} /><Field label="Téléphone" value={f.phone} onChange={(v) => setF({ ...f, phone: v })} /><Field label="E-mail" value={f.email} onChange={(v) => setF({ ...f, email: v })} /><Field label="Site" value={f.website} onChange={(v) => setF({ ...f, website: v })} /><Field label="Activité" value={f.activity} onChange={(v) => setF({ ...f, activity: v })} /><Field label="Tags (séparés par virgule)" value={tags} onChange={setTags} /></div><div className="mt-4 flex justify-end"><Button disabled={!f.companyName.trim() || (!f.phone.trim() && !f.email.trim())} onClick={() => void onSave({ ...f, tags: tags.split(",").map((x) => x.trim()).filter(Boolean) })}>Ajouter le prospect</Button></div></div>;
}

function Field({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) { return <label className="block text-sm font-semibold">{label}<Input type={type} className="mt-2" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} /></label>; }
function Metric({ label, value }: { label: string; value: string | number }) { return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></div>; }
function Info({ label, value }: { label: string; value: string }) { return <div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 break-words text-sm font-medium text-slate-700">{value}</p></div>; }
function StatusBadge({ status }: { status: ProspectStatus }) { return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold", status === "won" || status === "meeting" || status === "qualified" ? "bg-emerald-50 text-emerald-700" : status === "lost" || status === "do_not_call" ? "bg-red-50 text-red-700" : status === "callback" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600")}>{statusLabels[status] || status}</span>; }
function CampaignStatusBadge({ status }: { status: string }) { const classes = status === "active" ? "bg-emerald-50 text-emerald-700" : status === "paused" ? "bg-amber-50 text-amber-700" : status === "completed" ? "bg-slate-100 text-slate-600" : status === "scheduled" ? "bg-blue-50 text-blue-700" : "bg-violet-50 text-violet-700"; return <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-bold uppercase", classes)}>{status}</span>; }
function ScoreBadge({ score, priority, compact = false }: { score: number; priority?: string | null; compact?: boolean }) { const tone = score >= 70 ? "bg-emerald-50 text-emerald-700" : score >= 40 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"; return <span className={cn("inline-flex items-center gap-1 rounded-full font-bold", compact ? "px-2 py-0.5 text-[9px]" : "px-2.5 py-1 text-[10px]", tone)}>{score}/100{priority && priority !== "normal" ? ` · ${priority}` : ""}</span>; }
function TimelineItem({ title, detail, date }: { title: string; detail?: string | null; date: string }) { return <div className="relative pl-6 before:absolute before:left-[7px] before:top-5 before:h-[calc(100%+4px)] before:w-px before:bg-slate-200 last:before:hidden"><span className="absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-slate-900 ring-1 ring-slate-200" /><div className="rounded-xl bg-slate-50 p-3"><div className="flex justify-between gap-3"><p className="text-sm font-semibold">{title}</p><span className="shrink-0 text-[10px] text-slate-400">{new Date(date).toLocaleString("fr-FR")}</span></div>{detail && <p className="mt-1 text-xs leading-relaxed text-slate-500">{detail}</p>}</div></div>; }
function EmptyInline({ icon: Icon, title, text }: { icon: any; title: string; text: string }) { return <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white"><Icon className="h-4 w-4 text-slate-400" /></span><div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-slate-500">{text}</p></div></div>; }
function EmptyBlock({ icon: Icon, title, text }: { icon: any; title: string; text: string }) { return <div className="grid place-items-center p-10 text-center"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100"><Icon className="h-5 w-5 text-slate-400" /></span><p className="mt-3 font-semibold">{title}</p><p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p></div>; }
function PanelSkeleton() { return <div className="space-y-5"><div className="h-16 animate-pulse rounded-2xl bg-slate-200" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />)}</div><div className="h-72 animate-pulse rounded-2xl bg-slate-200" /></div>; }
function AlertLine({ count, text, onClick, tone = "warn" }: { count: number; text: string; onClick: () => void; tone?: "warn" | "good" }) { return <button onClick={onClick} className="flex w-full items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-left"><span className="text-white/65">{text}</span><span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", tone === "good" ? "bg-emerald-400/20 text-emerald-300" : count ? "bg-amber-400/20 text-amber-300" : "bg-white/10 text-white/40")}>{count}</span></button>; }
function ReviewCard({ title, lines }: { title: string; lines: string[] }) { return <div className="rounded-xl border bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-400">{title}</p>{lines.map((line, index) => <p key={index} className={cn("text-sm", index === 0 ? "mt-2 font-semibold" : "mt-1 text-slate-500")}>{line}</p>)}</div>; }
function formatDuration(seconds: number) { const min = Math.floor(seconds / 60); const sec = seconds % 60; return min ? `${min}m ${sec}s` : `${sec}s`; }
function localDateInput(date: Date) { const pad = (n: number) => String(n).padStart(2, "0"); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`; }
function countDelimiter(value: string, delimiter: string) { return value.split(delimiter).length - 1; }
function parseDelimitedLine(line: string, delimiter: string) { const cells: string[] = []; let current = ""; let quoted = false; for (let i = 0; i < line.length; i += 1) { const ch = line[i]; if (ch === '"') { if (quoted && line[i + 1] === '"') { current += '"'; i += 1; } else quoted = !quoted; } else if (ch === delimiter && !quoted) { cells.push(current.trim()); current = ""; } else current += ch; } cells.push(current.trim()); return cells; }
function valueAt(cols: string[], index: number | undefined) { return index === undefined || index < 0 ? "" : (cols[index] || "").trim(); }
