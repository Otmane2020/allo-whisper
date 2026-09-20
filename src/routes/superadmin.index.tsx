import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { PhoneCall } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listPublicDemoCalls, type PublicDemoCallRow } from "@/lib/superadmin.functions";

export const Route = createFileRoute("/superadmin/")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
  }),
  component: SuperAdminHome,
});

const STATUS_LABEL: Record<string, string> = {
  ok: "Appel lancé",
  rate_limited: "Limité",
  not_configured: "Passerelle non configurée",
  line_not_ready: "Ligne non enregistrée",
  gateway_unreachable: "Passerelle injoignable",
  gateway_unavailable: "Passerelle indisponible",
  failed: "Échec",
};

function statusVariant(status: string): "success" | "warning" | "neutral" | "destructive" {
  if (status === "ok") return "success";
  if (status === "rate_limited") return "neutral";
  if (
    status === "not_configured" ||
    status === "line_not_ready" ||
    status === "gateway_unreachable" ||
    status === "gateway_unavailable"
  ) {
    return "warning";
  }
  return "destructive";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function SuperAdminHome() {
  const load = useServerFn(listPublicDemoCalls);
  const { data, isLoading } = useQuery({
    queryKey: ["superadmin-public-demo-calls"],
    queryFn: () => load({}),
    refetchInterval: 30000,
  });

  const calls: PublicDemoCallRow[] = data?.ok ? data.calls : [];

  return (
    <div>
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <PhoneCall className="h-4 w-4" /> Prospection
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Appels de démo publique
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Historique des tentatives d'appel déclenchées depuis le bouton « Je teste l'IA » de la
          landing page — succès, limites atteintes, ou échecs de la passerelle.
        </p>
      </header>

      <section className="mt-6 rounded-2xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date / heure</TableHead>
              <TableHead>Numéro</TableHead>
              <TableHead>IP</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Message</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  Chargement…
                </TableCell>
              </TableRow>
            ) : calls.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  Aucun appel de démo publique enregistré pour le moment.
                </TableCell>
              </TableRow>
            ) : (
              calls.map((call) => (
                <TableRow key={call.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {formatDate(call.requestedAt)}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{call.phone}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {call.ip}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(call.status)}>
                      {STATUS_LABEL[call.status] ?? call.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-sm text-sm text-muted-foreground">
                    {call.message}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
