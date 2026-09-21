import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listPublicDemoCalls } from "@/lib/superadmin.functions";

export const Route = createFileRoute("/superadmin/prospects/history")({ component: ProspectHistoryPage });
function ProspectHistoryPage() {
  const load = useServerFn(listPublicDemoCalls);
  const { data, isLoading } = useQuery({ queryKey: ["prospect-conversation-history"], queryFn: () => load({ data: undefined }) });
  return <div><h1 className="font-display text-2xl font-bold">Historique des conversations prospects</h1><p className="mt-2 text-sm text-muted-foreground">Demandes et résultats des appels Olivia depuis la landing page.</p><div className="mt-6 overflow-x-auto rounded-2xl border bg-card"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b"><th className="p-3">Date</th><th className="p-3">Téléphone</th><th className="p-3">Statut</th><th className="p-3">Message</th></tr></thead><tbody>{isLoading ? <tr><td className="p-4" colSpan={4}>Chargement…</td></tr> : (data?.calls ?? []).map((call) => <tr className="border-b last:border-0" key={call.id}><td className="p-3">{new Date(call.requestedAt).toLocaleString("fr-FR")}</td><td className="p-3 font-mono">{call.phone}</td><td className="p-3">{call.status}</td><td className="p-3 text-muted-foreground">{call.message}</td></tr>)}</tbody></table></div></div>;
}
