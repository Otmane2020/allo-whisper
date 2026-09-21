import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LifeBuoy, Send, MessageSquare, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSupportTicket, listMySupportTickets, getMySupportTicket } from "@/lib/support.functions";

export const Route = createFileRoute("/dashboard/help")({ component: HelpPage });

type Ticket = { id:string; subject:string; status:string; priority:string; created_at:string; updated_at:string };
type Message = { id:string; direction:string; sender_email:string; recipient_email:string; body:string; created_at:string };

function statusLabel(status:string) {
  return ({open:"Ouvert",pending:"En attente",closed:"Fermé",resolved:"Résolu"} as Record<string,string>)[status] ?? status;
}
function formatDate(value:string) { return new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value)); }

function HelpPage() {
  const submitTicket = useServerFn(createSupportTicket);
  const loadTickets = useServerFn(listMySupportTickets);
  const loadTicket = useServerFn(getMySupportTicket);
  const [sending,setSending]=useState(false);
  const [loading,setLoading]=useState(true);
  const [form,setForm]=useState({name:"",subject:"",message:""});
  const [tickets,setTickets]=useState<Ticket[]>([]);
  const [selected,setSelected]=useState<{ticket:Ticket;messages:Message[]}|null>(null);

  async function refresh() {
    setLoading(true);
    try { const result=await loadTickets(); setTickets((result.tickets ?? []) as Ticket[]); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ void refresh(); },[]);

  async function openTicket(ticketId:string) {
    const result=await loadTicket({data:{ticketId}});
    if(result.ok && result.ticket) setSelected({ticket:result.ticket as Ticket,messages:(result.messages ?? []) as Message[]});
    else toast.error("Impossible de charger ce ticket.");
  }

  async function submit(e:React.FormEvent) {
    e.preventDefault(); setSending(true);
    try {
      const result=await submitTicket({data:form});
      if(!result.ok){toast.error(result.message);return;}
      toast.success("Demande créée. Vous pouvez suivre son traitement ci-dessous.");
      setForm({name:"",subject:"",message:""}); await refresh(); await openTicket(result.ticketId);
    } catch { toast.error("Envoi impossible. Réessayez."); }
    finally { setSending(false); }
  }

  return <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
    <div className="flex items-center gap-3"><LifeBuoy className="h-6 w-6 text-primary"/><h1 className="text-3xl font-bold">Aide & contact</h1></div>
    <p className="mt-2 text-muted-foreground">Créez une demande et suivez ici son statut ainsi que toutes les réponses du support.</p>

    <form onSubmit={submit} className="mt-8 space-y-5 rounded-3xl border bg-card p-6 shadow-sm">
      <div><label className="mb-2 block text-sm font-medium">Nom</label><Input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Votre nom ou entreprise"/></div>
      <div><label className="mb-2 block text-sm font-medium">Sujet</label><Input required minLength={3} value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} placeholder="Comment pouvons-nous vous aider ?"/></div>
      <div><label className="mb-2 block text-sm font-medium">Message</label><textarea required minLength={10} rows={6} value={form.message} onChange={e=>setForm({...form,message:e.target.value})} className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder="Décrivez votre demande…"/></div>
      <Button type="submit" disabled={sending}><Send className="mr-2 h-4 w-4"/>{sending?"Envoi…":"Créer le ticket"}</Button>
    </form>

    <section className="mt-10">
      <div className="mb-4 flex items-center gap-2"><MessageSquare className="h-5 w-5"/><h2 className="text-xl font-semibold">Mes demandes</h2></div>
      {loading ? <p className="text-sm text-muted-foreground">Chargement…</p> :
       tickets.length===0 ? <div className="rounded-2xl border p-6 text-sm text-muted-foreground">Aucun ticket pour le moment.</div> :
       <div className="space-y-3">{tickets.map(t=><button key={t.id} onClick={()=>void openTicket(t.id)} className="flex w-full items-center justify-between rounded-2xl border bg-card p-4 text-left transition hover:bg-muted/50">
         <div><div className="font-medium">{t.subject}</div><div className="mt-1 text-xs text-muted-foreground">#{t.id.slice(0,8)} · Créé le {formatDate(t.created_at)} · Mis à jour le {formatDate(t.updated_at)}</div></div>
         <div className="flex items-center gap-3"><span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{statusLabel(t.status)}</span><ChevronRight className="h-4 w-4"/></div>
       </button>)}</div>}
    </section>

    {selected && <div className="mt-8 rounded-3xl border bg-card p-6">
      <div className="flex items-start justify-between gap-4"><div><div className="text-xs text-muted-foreground">Ticket #{selected.ticket.id.slice(0,8)}</div><h2 className="mt-1 text-xl font-semibold">{selected.ticket.subject}</h2><div className="mt-2 text-sm">Statut : <strong>{statusLabel(selected.ticket.status)}</strong></div></div><Button variant="ghost" size="icon" onClick={()=>setSelected(null)}><X className="h-4 w-4"/></Button></div>
      <div className="mt-6 space-y-4">{selected.messages.map(m=><div key={m.id} className={`flex ${m.direction==="inbound"?"justify-end":"justify-start"}`}><div className="max-w-[85%] rounded-2xl border bg-background p-4"><div className="mb-2 text-xs font-medium text-muted-foreground">{m.direction==="inbound"?"Vous":"Support AlloClient"} · {formatDate(m.created_at)}</div><p className="whitespace-pre-wrap text-sm">{m.body}</p></div></div>)}</div>
    </div>}
  </div>;
}
