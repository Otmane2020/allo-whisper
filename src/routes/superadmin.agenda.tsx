import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listSalesAgenda, updateSalesMeetingStatus } from "@/lib/sales-agenda.functions";

export const Route = createFileRoute("/superadmin/agenda")({ component: AgendaPage });

function AgendaPage() {
  const query = useQuery({ queryKey: ["superadmin-sales-agenda"], queryFn: () => listSalesAgenda() });
  const meetings = query.data?.meetings ?? [];
  const change = async (id: string, status: "requested"|"confirmed"|"completed"|"cancelled") => {
    await updateSalesMeetingStatus({ data: { id, status } });
    await query.refetch();
  };
  return <div className="space-y-6">
    <div><h1 className="flex items-center gap-2 text-2xl font-bold"><CalendarDays className="h-6 w-6"/>Agenda commercial</h1>
      <p className="mt-1 text-sm text-muted-foreground">Rendez-vous et demandes de démo créés par Olivia depuis la landing page et les cold calls.</p></div>
    <div className="grid gap-4">
      {meetings.length === 0 && <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Aucun rendez-vous pour le moment.</div>}
      {meetings.map((m:any) => <article key={m.id} className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="font-semibold">{m.name} · {m.activity}</h2>
            <p className="text-sm text-muted-foreground">{m.email} · {m.phone}</p></div>
          <span className="rounded-full border px-3 py-1 text-xs">{m.status || "requested"}</span>
        </div>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <p><b>Créneau demandé :</b> {m.preferred_date}</p><p><b>Source :</b> {m.source === "cold_call" ? "Cold call Olivia" : "Landing page"}</p>
          {m.need && <p className="sm:col-span-2"><b>Besoin :</b> {m.need}</p>}
          {m.note && <p className="sm:col-span-2"><b>Note :</b> {m.note}</p>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void change(m.id,"confirmed")}>Confirmer</Button>
          <Button size="sm" variant="outline" onClick={() => void change(m.id,"completed")}>Terminé</Button>
          <Button size="sm" variant="ghost" onClick={() => void change(m.id,"cancelled")}>Annuler</Button>
        </div>
      </article>)}
    </div>
  </div>;
}
