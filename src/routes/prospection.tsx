import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bot,
  Building2,
  ChevronRight,
  Clock3,
  CreditCard,
  FileUp,
  History,
  LayoutDashboard,
  ListFilter,
  LogOut,
  Megaphone,
  Phone,
  PhoneCall,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Target,
  Upload,
  UsersRound,
  WandSparkles,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/logo-mark";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  addProspectionProspect,
  getProspectionDashboard,
  getProspectionWorkspace,
  importProspectionProspects,
  listProspectionCalls,
  listProspectionCampaigns,
  listProspectionProspects,
  requestProspectionNumber,
  saveProspectionCampaign,
  saveProspectionWorkspace,
  updateProspectionProspectStatus,
} from "@/lib/prospection.functions";
import { createProspectionCheckout, getProspectionBilling } from "@/lib/prospection-billing.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prospection")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: ProspectionApp,
});

type Tab = "dashboard" | "prospects" | "campaigns" | "calls" | "number" | "billing" | "settings";

const nav = [
  ["dashboard", "Vue d’ensemble", LayoutDashboard],
  ["prospects", "Prospects", UsersRound],
  ["campaigns", "Campagnes", Megaphone],
  ["calls", "Historique appels", History],
  ["number", "Numéro & OVH", Phone],
  ["billing", "Facturation", CreditCard],
  ["settings", "Réglages IA", Settings2],
] as const;

function ProspectionApp() {
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const loadWorkspace = useServerFn(getProspectionWorkspace);
  const saveWorkspace = useServerFn(saveProspectionWorkspace);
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

  return (
    <div className="min-h-screen bg-[#f6f7f9] lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-slate-950 text-white lg:flex lg:min-h-screen lg:flex-col">
        <div className="border-b border-white/10 p-5">
          <Link to="/" className="flex items-center gap-3">
            <LogoMark className="h-9 w-9" />
            <div><p className="font-display text-lg font-bold">AlloClient</p><p className="text-xs text-white/50">Prospection commerciale</p></div>
          </Link>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {nav.map(([key, label, Icon]) => (
            <button key={key} onClick={() => setTab(key)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition", tab === key ? "bg-white text-slate-950" : "text-white/65 hover:bg-white/10 hover:text-white")}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>
        <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="truncate text-xs text-white/50">{user?.email}</p>
          <button className="mt-3 flex items-center gap-2 text-xs font-semibold text-white/70 hover:text-white" onClick={async () => { await supabase.auth.signOut(); void navigate({ to: "/auth" }); }}><LogOut className="h-4 w-4" /> Se déconnecter</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700">Prospection</span><span className="text-xs text-slate-400">isolé du Standard</span></div>
              <h1 className="mt-1 font-display text-xl font-bold text-slate-950">{workspaceState.workspace.company_name}</h1>
            </div>
            <div className="flex items-center gap-2"><Button variant="outline" size="sm" onClick={() => setTab("prospects")}><Plus className="mr-2 h-4 w-4" /> Prospect</Button><Button size="sm" onClick={() => setTab("campaigns")}><PhoneCall className="mr-2 h-4 w-4" /> Nouvelle campagne</Button></div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <div className="mb-5 flex gap-2 overflow-x-auto lg:hidden">
            {nav.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={cn("whitespace-nowrap rounded-full border px-3 py-2 text-xs font-semibold", tab === key ? "border-slate-950 bg-slate-950 text-white" : "bg-white")}>{label}</button>)}
          </div>
          {tab === "dashboard" && <DashboardPanel />}
          {tab === "prospects" && <ProspectsPanel />}
          {tab === "campaigns" && <CampaignsPanel />}
          {tab === "calls" && <CallsPanel />}
          {tab === "number" && <NumberPanel current={workspaceState.number} onSaved={refreshWorkspace} />}
          {tab === "billing" && <BillingPanel />}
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
  return <div className="min-h-screen bg-slate-950 px-4 py-10 text-white">
    <div className="mx-auto max-w-4xl">
      <Link to="/" className="mb-10 inline-flex items-center gap-3"><LogoMark className="h-10 w-10" /><span className="font-display text-xl font-bold">AlloClient Prospection</span></Link>
      <div className="grid gap-8 lg:grid-cols-[1fr_.8fr]">
        <div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">Étape {step}/3</span>
          <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Créez votre équipe commerciale IA.</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/60">Un espace séparé pour importer vos prospects, lancer des campagnes, suivre les appels, qualifier les leads et gérer votre numéro sortant.</p>
        </div>
        <div className="rounded-[28px] bg-white p-6 text-slate-950 shadow-2xl">
          {step === 1 && <div className="space-y-4"><h2 className="font-display text-2xl font-bold">Votre activité</h2><Field label="Nom de l’entreprise" value={form.companyName} onChange={(v) => update("companyName", v)} /><Field label="Site web" value={form.website} onChange={(v) => update("website", v)} placeholder="https://..." /><Field label="Secteur" value={form.industry} onChange={(v) => update("industry", v)} placeholder="Immobilier, e-commerce, services…" /><Button className="w-full" disabled={form.companyName.trim().length < 2} onClick={() => setStep(2)}>Continuer <ChevronRight className="ml-2 h-4 w-4" /></Button></div>}
          {step === 2 && <div className="space-y-4"><h2 className="font-display text-2xl font-bold">Votre commerciale IA</h2><Field label="Prénom de l’agent" value={form.agentName} onChange={(v) => update("agentName", v)} /><label className="block text-sm font-semibold">Consignes commerciales<textarea className="mt-2 min-h-32 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-slate-950" value={form.agentPrompt} onChange={(e) => update("agentPrompt", e.target.value)} placeholder="Ton, qualification, objections, prise de rendez-vous…" /></label><div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={() => setStep(1)}>Retour</Button><Button className="flex-1" onClick={() => setStep(3)}>Continuer</Button></div></div>}
          {step === 3 && <div className="space-y-5"><div className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><WandSparkles /></div><div><h2 className="font-display text-2xl font-bold">Votre espace est prêt</h2><p className="mt-2 text-sm leading-relaxed text-slate-500">Vous pourrez ensuite importer un CSV, demander un numéro AlloClient ou connecter votre numéro via redirection OVH, puis activer un forfait Prospection indépendant.</p></div><Button className="w-full" disabled={saving} onClick={async () => { setSaving(true); try { await saveWorkspace({ data: form }); await onDone(); } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); } }}>{saving ? "Création…" : "Ouvrir mon espace Prospection"}</Button></div>}
        </div>
      </div>
    </div>
  </div>;
}

function DashboardPanel() {
  const fn = useServerFn(getProspectionDashboard); const [data, setData] = useState<any>(null);
  useEffect(() => { void fn().then(setData).catch((e) => toast.error(e.message)); }, []);
  const cards = [["Prospects", data?.prospects ?? 0, UsersRound], ["Appels", data?.calls ?? 0, PhoneCall], ["Décrochés", data?.connected ?? 0, Phone], ["Qualifiés", data?.qualified ?? 0, Target]] as const;
  return <div className="space-y-6"><div><p className="text-sm font-semibold text-slate-500">Pilotage commercial</p><h2 className="font-display text-3xl font-bold">Vue d’ensemble</h2></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, value, Icon]) => <div key={label} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-500">{label}</span><Icon className="h-5 w-5 text-slate-400" /></div><p className="mt-3 text-3xl font-bold">{value}</p></div>)}</div><div className="grid gap-4 lg:grid-cols-[1.4fr_.8fr]"><div className="rounded-2xl border bg-white p-5"><h3 className="font-display text-lg font-bold">Performance</h3><div className="mt-5 grid grid-cols-3 gap-3"><Metric label="Conversion" value={`${data?.conversionRate ?? 0}%`} /><Metric label="Campagnes actives" value={data?.activeCampaigns ?? 0} /><Metric label="Taux de contact" value={data?.calls ? `${Math.round(((data?.connected ?? 0) / data.calls) * 100)}%` : "0%"} /></div></div><div className="rounded-2xl bg-slate-950 p-5 text-white"><Sparkles className="h-5 w-5 text-emerald-300" /><h3 className="mt-4 font-display text-lg font-bold">Conseil IA</h3><p className="mt-2 text-sm leading-relaxed text-white/60">Importez d’abord une liste ciblée, puis créez une campagne avec un objectif unique : qualification, rendez-vous ou relance.</p></div></div></div>;
}

function ProspectsPanel() {
  const listFn = useServerFn(listProspectionProspects); const addFn = useServerFn(addProspectionProspect); const importFn = useServerFn(importProspectionProspects); const statusFn = useServerFn(updateProspectionProspectStatus);
  const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState(""); const [showAdd, setShowAdd] = useState(false);
  const load = () => listFn().then(setRows).catch((e) => toast.error(e.message)); useEffect(() => { void load(); }, []);
  const filtered = useMemo(() => rows.filter((r) => [r.company_name, r.contact_name, r.phone, r.email].join(" ").toLowerCase().includes(q.toLowerCase())), [rows, q]);
  const importCsv = async (file: File) => { const text = await file.text(); const lines = text.split(/\r?\n/).filter(Boolean); if (lines.length < 2) return; const headers = lines[0].split(/[;,]/).map((x) => x.trim().toLowerCase()); const idx = (names: string[]) => headers.findIndex((h) => names.includes(h)); const parsed = lines.slice(1).map((line) => { const c = line.split(/[;,]/).map((x) => x.trim().replace(/^"|"$/g, "")); return { companyName: c[idx(["company","company_name","entreprise","societe"])] || c[0] || "Prospect", contactName: c[idx(["contact","contact_name","nom"])] || "", phone: c[idx(["phone","telephone","tel"])] || "", email: c[idx(["email","mail"])] || "", website: c[idx(["website","site","url"])] || "", activity: c[idx(["activity","activite","industry"])] || "", source: "csv", status: "new", notes: "" }; }).filter((r) => r.companyName); await importFn({ data: { rows: parsed.slice(0, 2000) } }); toast.success(`${Math.min(parsed.length, 2000)} prospects importés`); await load(); };
  return <div className="space-y-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-semibold text-slate-500">Base commerciale</p><h2 className="font-display text-3xl font-bold">Prospects</h2></div><div className="flex gap-2"><label className="inline-flex cursor-pointer items-center rounded-xl border bg-white px-4 py-2 text-sm font-semibold"><Upload className="mr-2 h-4 w-4" /> Import CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f=e.target.files?.[0]; if(f) void importCsv(f); }} /></label><Button onClick={() => setShowAdd(!showAdd)}><Plus className="mr-2 h-4 w-4" /> Ajouter</Button></div></div>{showAdd && <QuickAdd onSave={async (data) => { await addFn({ data }); setShowAdd(false); await load(); }} />}<div className="rounded-2xl border bg-white"><div className="flex items-center gap-2 border-b p-4"><Search className="h-4 w-4 text-slate-400" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une entreprise, un contact, un numéro…" className="border-0 shadow-none focus-visible:ring-0" /></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><th className="px-4 py-3">Entreprise</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Téléphone</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Source</th></tr></thead><tbody>{filtered.map((r) => <tr key={r.id} className="border-b last:border-0"><td className="px-4 py-3 font-semibold">{r.company_name}</td><td className="px-4 py-3 text-slate-600">{r.contact_name || "—"}</td><td className="px-4 py-3 font-mono text-xs">{r.phone || "—"}</td><td className="px-4 py-3"><select value={r.status} onChange={async (e) => { await statusFn({ data: { id: r.id, status: e.target.value as any } }); await load(); }} className="rounded-lg border bg-white px-2 py-1 text-xs"><option value="new">Nouveau</option><option value="queued">À appeler</option><option value="called">Appelé</option><option value="callback">À rappeler</option><option value="qualified">Qualifié</option><option value="meeting">RDV</option><option value="won">Gagné</option><option value="lost">Perdu</option><option value="do_not_call">Ne plus appeler</option></select></td><td className="px-4 py-3 text-xs text-slate-500">{r.source}</td></tr>)}</tbody></table></div></div></div>;
}

function CampaignsPanel() {
  const listFn=useServerFn(listProspectionCampaigns); const saveFn=useServerFn(saveProspectionCampaign); const [rows,setRows]=useState<any[]>([]); const [editing,setEditing]=useState(false); const [form,setForm]=useState({name:"",objective:"Prendre un rendez-vous",script:"Bonjour, Olivia de chez {{company}}. Je vous appelle car nous aidons des entreprises comme la vôtre à ne plus perdre d’opportunités. Je peux vous prendre vingt secondes ?",dailyLimit:50,status:"draft" as const}); const load=()=>listFn().then(setRows).catch((e)=>toast.error(e.message)); useEffect(()=>{void load();},[]);
  return <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-slate-500">Automatisation</p><h2 className="font-display text-3xl font-bold">Campagnes</h2></div><Button onClick={()=>setEditing(!editing)}><Plus className="mr-2 h-4 w-4"/>Créer</Button></div>{editing&&<div className="rounded-2xl border bg-white p-5"><div className="grid gap-4 md:grid-cols-2"><Field label="Nom" value={form.name} onChange={(v)=>setForm({...form,name:v})}/><Field label="Objectif" value={form.objective} onChange={(v)=>setForm({...form,objective:v})}/></div><label className="mt-4 block text-sm font-semibold">Script IA<textarea className="mt-2 min-h-40 w-full rounded-xl border p-3 text-sm" value={form.script} onChange={(e)=>setForm({...form,script:e.target.value})}/></label><div className="mt-4 flex justify-end"><Button onClick={async()=>{await saveFn({data:{...form,status:"draft"}});setEditing(false);await load();}}>Enregistrer la campagne</Button></div></div>}<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map((c)=><div key={c.id} className="rounded-2xl border bg-white p-5"><div className="flex items-center justify-between"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{c.status}</span><Megaphone className="h-5 w-5 text-slate-400"/></div><h3 className="mt-4 font-display text-xl font-bold">{c.name}</h3><p className="mt-2 text-sm text-slate-500">{c.objective||"Objectif commercial"}</p><div className="mt-4 flex items-center justify-between text-xs text-slate-500"><span>{c.daily_limit} appels/jour</span><Button size="sm" variant="outline">Ouvrir</Button></div></div>)}</div></div>;
}

function CallsPanel(){const fn=useServerFn(listProspectionCalls);const[rows,setRows]=useState<any[]>([]);useEffect(()=>{void fn().then(setRows).catch((e)=>toast.error(e.message));},[]);return <div className="space-y-5"><div><p className="text-sm font-semibold text-slate-500">Traçabilité</p><h2 className="font-display text-3xl font-bold">Historique des appels</h2></div><div className="rounded-2xl border bg-white"><div className="divide-y">{rows.length===0?<div className="p-10 text-center text-sm text-slate-500">Aucun appel de prospection pour le moment.</div>:rows.map((r)=><div key={r.id} className="grid gap-2 p-4 sm:grid-cols-[1.2fr_.8fr_.7fr_.7fr] sm:items-center"><div><p className="font-semibold">{r.prospection_prospects?.company_name||"Prospect"}</p><p className="text-xs text-slate-500">{r.prospection_prospects?.contact_name||r.prospection_prospects?.phone||"—"}</p></div><span className="text-sm">{r.status}</span><span className="text-sm text-slate-500">{Math.floor((r.duration_seconds||0)/60)}m {(r.duration_seconds||0)%60}s</span><span className="text-xs text-slate-400">{new Date(r.created_at).toLocaleString("fr-FR")}</span></div>)}</div></div></div>}

function NumberPanel({current,onSaved}:{current:any;onSaved:()=>Promise<void>}){const fn=useServerFn(requestProspectionNumber);const[mode,setMode]=useState<"new_number"|"existing_number">(current?.mode||"new_number");const[prefix,setPrefix]=useState(current?.requested_prefix||"01");const[number,setNumber]=useState(current?.public_number||"");return <div className="space-y-5"><div><p className="text-sm font-semibold text-slate-500">Téléphonie sortante</p><h2 className="font-display text-3xl font-bold">Numéro & raccordement OVH</h2></div><div className="grid gap-4 lg:grid-cols-2"><button onClick={()=>setMode("new_number")} className={cn("rounded-2xl border bg-white p-5 text-left",mode==="new_number"&&"border-slate-950 ring-2 ring-slate-950/10")}><Phone className="h-6 w-6"/><h3 className="mt-4 font-display text-lg font-bold">Nouveau numéro AlloClient</h3><p className="mt-2 text-sm text-slate-500">Nous attribuons un numéro dédié à vos campagnes sortantes.</p></button><button onClick={()=>setMode("existing_number")} className={cn("rounded-2xl border bg-white p-5 text-left",mode==="existing_number"&&"border-slate-950 ring-2 ring-slate-950/10")}><Building2 className="h-6 w-6"/><h3 className="mt-4 font-display text-lg font-bold">Garder mon numéro</h3><p className="mt-2 text-sm text-slate-500">Vous conservez votre numéro et le raccordez vers la passerelle AlloClient/OVH.</p></button></div><div className="rounded-2xl border bg-white p-5"><div className="grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold">Préfixe souhaité<select className="mt-2 h-10 w-full rounded-xl border px-3" value={prefix} onChange={(e)=>setPrefix(e.target.value)}>{["01","02","03","04","05","09"].map(x=><option key={x}>{x}</option>)}</select></label>{mode==="existing_number"&&<Field label="Votre numéro actuel" value={number} onChange={setNumber} placeholder="01 23 45 67 89"/>}</div><div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Le raccordement OVH est traité comme une ressource Prospection : il n’écrase pas la configuration téléphonique de votre Standard.</div><Button className="mt-4" onClick={async()=>{await fn({data:{mode,prefix:prefix as any,currentNumber:number}});toast.success("Demande de ligne Prospection enregistrée");await onSaved();}}>Enregistrer la demande</Button></div>{current&&<div className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Statut actuel</p><p className="mt-1 font-semibold">{current.status}</p>{current.public_number&&<p className="mt-2 font-mono text-lg">{current.public_number}</p>}</div>}</div>}

function BillingPanel(){const checkout=useServerFn(createProspectionCheckout);const billing=useServerFn(getProspectionBilling);const[state,setState]=useState<any>(null);const[busy,setBusy]=useState("");useEffect(()=>{void billing().then(setState).catch(()=>{});},[]);const plans=[{id:"start",name:"Start",price:99,minutes:500},{id:"growth",name:"Growth",price:199,minutes:1500},{id:"scale",name:"Scale",price:399,minutes:4000}] as const;return <div className="space-y-5"><div><p className="text-sm font-semibold text-slate-500">Abonnement séparé</p><h2 className="font-display text-3xl font-bold">Facturation Prospection</h2><p className="mt-2 max-w-2xl text-sm text-slate-500">Cet abonnement utilise sa propre table, ses propres métadonnées Stripe et son propre webhook. Il ne modifie pas le forfait du Standard.</p></div>{state&&<div className="rounded-2xl border bg-white p-4 text-sm"><span className="font-semibold">Abonnement actuel :</span> {state.plan} · {state.status} · {state.used_minutes||0}/{state.included_minutes||0} min</div>}<div className="grid gap-4 lg:grid-cols-3">{plans.map(p=><div key={p.id} className="rounded-2xl border bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-500">Prospection {p.name}</p><div className="mt-3"><span className="text-4xl font-extrabold">{p.price} €</span><span className="text-slate-500">/mois</span></div><p className="mt-3 text-sm text-slate-600">{p.minutes.toLocaleString("fr-FR")} minutes de prospection incluses</p><ul className="mt-5 space-y-2 text-sm text-slate-600"><li>✓ Campagnes IA sortantes</li><li>✓ Import prospects CSV</li><li>✓ Historique et qualification</li><li>✓ Numéro/raccordement OVH dédié</li></ul><Button className="mt-6 w-full" disabled={!!busy} onClick={async()=>{setBusy(p.id);const r=await checkout({data:{plan:p.id}});setBusy("");if(r.ok) window.location.assign(r.url);else toast.error(r.message);}}>{busy===p.id?"Ouverture…":"Choisir ce forfait"}</Button></div>)}</div></div>}

function SettingsPanel({workspace,onSaved}:{workspace:any;onSaved:()=>Promise<void>}){const fn=useServerFn(saveProspectionWorkspace);const[form,setForm]=useState({companyName:workspace.company_name||"",website:workspace.website||"",industry:workspace.industry||"",agentName:workspace.agent_name||"Olivia",agentPrompt:workspace.agent_prompt||""});return <div className="space-y-5"><div><p className="text-sm font-semibold text-slate-500">Agent commercial</p><h2 className="font-display text-3xl font-bold">Réglages IA</h2></div><div className="rounded-2xl border bg-white p-5"><div className="grid gap-4 md:grid-cols-2"><Field label="Entreprise" value={form.companyName} onChange={(v)=>setForm({...form,companyName:v})}/><Field label="Site" value={form.website} onChange={(v)=>setForm({...form,website:v})}/><Field label="Secteur" value={form.industry} onChange={(v)=>setForm({...form,industry:v})}/><Field label="Nom de la commerciale IA" value={form.agentName} onChange={(v)=>setForm({...form,agentName:v})}/></div><label className="mt-4 block text-sm font-semibold">Prompt commercial<textarea className="mt-2 min-h-48 w-full rounded-xl border p-3 text-sm" value={form.agentPrompt} onChange={(e)=>setForm({...form,agentPrompt:e.target.value})}/></label><Button className="mt-4" onClick={async()=>{await fn({data:form});toast.success("Réglages Prospection enregistrés");await onSaved();}}>Enregistrer</Button></div></div>}

function QuickAdd({onSave}:{onSave:(data:any)=>Promise<void>}){const[f,setF]=useState({companyName:"",contactName:"",phone:"",email:"",website:"",activity:"",source:"manual",status:"new",notes:""});return <div className="rounded-2xl border bg-white p-5"><div className="grid gap-4 md:grid-cols-3"><Field label="Entreprise" value={f.companyName} onChange={(v)=>setF({...f,companyName:v})}/><Field label="Contact" value={f.contactName} onChange={(v)=>setF({...f,contactName:v})}/><Field label="Téléphone" value={f.phone} onChange={(v)=>setF({...f,phone:v})}/><Field label="Email" value={f.email} onChange={(v)=>setF({...f,email:v})}/><Field label="Site" value={f.website} onChange={(v)=>setF({...f,website:v})}/><Field label="Activité" value={f.activity} onChange={(v)=>setF({...f,activity:v})}/></div><div className="mt-4 flex justify-end"><Button onClick={()=>void onSave(f)}>Ajouter le prospect</Button></div></div>}
function Field({label,value,onChange,placeholder}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string}){return <label className="block text-sm font-semibold">{label}<Input className="mt-2" value={value} onChange={(e)=>onChange(e.target.value)} placeholder={placeholder}/></label>}
function Metric({label,value}:{label:string;value:string|number}){return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></div>}
