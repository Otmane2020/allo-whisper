import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Inbox, Send, TicketCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listSupportMailbox, replySupportTicket, setSupportTicketStatus } from "@/lib/support-admin.functions";

export const Route = createFileRoute("/superadmin/support")({ component: SupportAdminPage });

function SupportAdminPage() {
  const load = useServerFn(listSupportMailbox), reply = useServerFn(replySupportTicket), setStatus = useServerFn(setSupportTicketStatus);
  const [data,setData]=useState<any>({tickets:[],messages:[]}); const [selected,setSelected]=useState<string|null>(null); const [text,setText]=useState("");
  async function refresh(){const r=await load(); if(r.ok){setData(r); if(!selected&&r.tickets[0])setSelected(r.tickets[0].id);}}
  useEffect(()=>{void refresh();},[]);
  const ticket=data.tickets.find((t:any)=>t.id===selected); const messages=useMemo(()=>data.messages.filter((m:any)=>m.ticket_id===selected),[data,selected]);
  async function send(){if(!selected||!text.trim())return; const r=await reply({data:{ticketId:selected,message:text}}); r.ok?toast.success(r.message):toast.error(r.message); if(r.ok){setText("");await refresh();}}
  async function close(){if(!selected)return; const r=await setStatus({data:{ticketId:selected,status:"closed"}}); r.ok?toast.success(r.message):toast.error(r.message); await refresh();}
  return <div>
    <div className="mb-6 flex items-center gap-3"><TicketCheck className="h-6 w-6"/><div><h1 className="text-2xl font-bold">Support & messagerie</h1><p className="text-sm text-muted-foreground">Boîte de réception, messages envoyés et tickets clients.</p></div></div>
    <div className="grid min-h-[620px] overflow-hidden rounded-3xl border bg-card lg:grid-cols-[340px_1fr]">
      <aside className="border-r"><div className="flex gap-2 border-b p-4 text-sm font-semibold"><Inbox className="h-4 w-4"/> Réception <span className="ml-auto">{data.tickets.length}</span></div>
        <div className="max-h-[570px] overflow-auto">{data.tickets.map((t:any)=><button key={t.id} onClick={()=>setSelected(t.id)} className={`block w-full border-b p-4 text-left hover:bg-secondary/50 ${selected===t.id?"bg-secondary":""}`}><div className="truncate font-semibold">{t.subject}</div><div className="mt-1 truncate text-xs text-muted-foreground">{t.requester_name||t.requester_email}</div><div className="mt-2 text-[11px] uppercase">{t.status}</div></button>)}</div>
      </aside>
      <section className="flex min-w-0 flex-col">{ticket?<><div className="border-b p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{ticket.subject}</h2><p className="text-sm text-muted-foreground">{ticket.requester_email}</p></div><Button variant="outline" size="sm" onClick={close}>Fermer</Button></div></div>
        <div className="flex-1 space-y-4 overflow-auto p-5">{messages.map((m:any)=><div key={m.id} className={`max-w-[85%] rounded-2xl p-4 text-sm ${m.direction==="outbound"?"ml-auto bg-primary text-primary-foreground":"bg-secondary"}`}><div className="mb-2 text-xs opacity-70">{m.direction==="outbound"?"Envoyé":"Reçu"} · {m.sender_email}</div><div className="whitespace-pre-wrap">{m.body}</div></div>)}</div>
        <div className="border-t p-4"><textarea rows={4} value={text} onChange={e=>setText(e.target.value)} className="w-full rounded-xl border bg-background p-3 text-sm" placeholder="Répondre au client…"/><div className="mt-2 flex justify-end"><Button onClick={send}><Send className="mr-2 h-4 w-4"/>Envoyer</Button></div></div></>:<div className="grid flex-1 place-items-center text-muted-foreground">Aucun ticket sélectionné.</div>}</section>
    </div>
  </div>;
}
