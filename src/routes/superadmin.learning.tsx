import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BrainCircuit } from "lucide-react";
import { listVoiceLearning } from "@/lib/sales-agenda.functions";

export const Route = createFileRoute("/superadmin/learning")({ component: LearningPage });

function LearningPage() {
  const query = useQuery({ queryKey: ["voice-learning"], queryFn: () => listVoiceLearning() });
  const data = query.data;
  const summary = data?.summary ?? {};
  const events = data?.events ?? [];
  return <div className="space-y-6">
    <div><h1 className="flex items-center gap-2 text-2xl font-bold"><BrainCircuit className="h-6 w-6"/>Learning Olivia</h1>
      <p className="mt-1 text-sm text-muted-foreground">Mesure les actions et résultats des appels. Les données servent à améliorer les prompts sans modification silencieuse de la production.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Object.entries(summary).map(([key,value]) => <div key={key} className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{key}</p><p className="mt-1 text-2xl font-bold">{String(value)}</p></div>)}
    </div>
    <div className="overflow-hidden rounded-xl border bg-card"><table className="w-full text-sm"><thead className="bg-secondary/50"><tr><th className="p-3 text-left">Date</th><th className="p-3 text-left">Parcours</th><th className="p-3 text-left">Événement</th><th className="p-3 text-left">Contexte</th></tr></thead>
      <tbody>{events.slice(0,100).map((e:any)=><tr key={e.id} className="border-t"><td className="p-3">{new Date(e.created_at).toLocaleString("fr-FR")}</td><td className="p-3">{e.call_purpose || "standard"}</td><td className="p-3 font-medium">{e.event_type}</td><td className="max-w-md truncate p-3 text-muted-foreground">{JSON.stringify(e.payload)}</td></tr>)}</tbody>
    </table></div>
  </div>;
}
