import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listSalesProspects, createSalesProspect } from "@/lib/prospects.functions";

export const Route = createFileRoute("/superadmin/prospects")({ component: ProspectsPage });
function ProspectsPage() {
  const load = useServerFn(listSalesProspects); const create = useServerFn(createSalesProspect);
  const query = useQuery({ queryKey: ["sales-prospects"], queryFn: () => load({ data: undefined }) });
  const [companyName, setCompanyName] = useState(""); const [phone, setPhone] = useState(""); const [activity, setActivity] = useState("");
  const add = async () => { if (!companyName.trim()) return; const result = await create({ data: { companyName, phone, activity } }); if (result.ok) { setCompanyName(""); setPhone(""); setActivity(""); await query.refetch(); } };
  return <div><h1 className="font-display text-2xl font-bold">Prospects commerciaux</h1><p className="mt-2 text-sm text-muted-foreground">Liste qualifiée avant appel Olivia. Vérifiez chaque contact et son accord de prospection.</p><div className="mt-6 grid gap-2 rounded-2xl border bg-card p-4 sm:grid-cols-4"><Input placeholder="Commerce / magasin" value={companyName} onChange={e=>setCompanyName(e.target.value)} /><Input placeholder="Téléphone" value={phone} onChange={e=>setPhone(e.target.value)} /><Input placeholder="Activité" value={activity} onChange={e=>setActivity(e.target.value)} /><Button onClick={()=>void add()}>Ajouter</Button></div><div className="mt-6 overflow-x-auto rounded-2xl border bg-card"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b"><th className="p-3">Entreprise</th><th className="p-3">Téléphone</th><th className="p-3">Activité</th><th className="p-3">Statut</th></tr></thead><tbody>{(query.data?.prospects ?? []).map((p:any)=><tr className="border-b last:border-0" key={p.id}><td className="p-3 font-medium">{p.company_name}</td><td className="p-3">{p.phone || "—"}</td><td className="p-3">{p.activity || "—"}</td><td className="p-3">{p.status}</td></tr>)}</tbody></table></div></div>;
}
