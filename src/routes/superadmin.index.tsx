import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { PhoneCall, Radio } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  listLineActivationRequests,
  listPublicDemoCalls,
  updateLineActivationRequest,
  type LineActivationRequestRow,
  type PublicDemoCallRow,
} from "@/lib/superadmin.functions";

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

const LINE_STATUS_LABEL: Record<string, string> = {
  requested: "Demande reçue",
  provisioning: "En préparation",
  action_required: "Action requise",
  active: "Active",
};

const CONNECTION_LABEL: Record<string, string> = {
  new_number: "Nouveau numéro",
  forward_all: "Renvoi de tous les appels",
  forward_overflow: "Renvoi si non-réponse",
  forward_off_hours: "Renvoi hors horaires",
  portability: "Portabilité",
};

function lineStatusVariant(status: string): "success" | "warning" | "neutral" | "destructive" {
  if (status === "active") return "success";
  if (status === "action_required") return "destructive";
  if (status === "provisioning") return "warning";
  return "neutral";
}

function formatOptionalDate(value: string | null) {
  return value ? formatDate(value) : "—";
}

function SuperAdminHome() {
  const load = useServerFn(listPublicDemoCalls);
  const loadLineRequests = useServerFn(listLineActivationRequests);
  const updateLineRequest = useServerFn(updateLineActivationRequest);
  const [lineNumbers, setLineNumbers] = useState<Record<string, string>>({});
  const [updatingBusinessId, setUpdatingBusinessId] = useState<string | null>(null);
  const { data, isLoading, refetch: refetchCalls } = useQuery({
    queryKey: ["superadmin-public-demo-calls"],
    queryFn: () => load({}),
    retry: false,
    refetchInterval: 30000,
  });
  const lineRequestsQuery = useQuery({
    queryKey: ["superadmin-line-activation-requests"],
    queryFn: () => loadLineRequests({}),
    retry: false,
    refetchInterval: 30000,
  });

  const calls: PublicDemoCallRow[] = data?.ok ? data.calls : [];
  const callsError = data && !data.ok ? ((data as { message?: string }).message ?? "Erreur") : null;
  const lineRequests: LineActivationRequestRow[] =
    lineRequestsQuery.data?.ok ? lineRequestsQuery.data.requests : [];
  const lineRequestsError =
    lineRequestsQuery.data && !lineRequestsQuery.data.ok
      ? ((lineRequestsQuery.data as { message?: string }).message ?? "Erreur")
      : null;

  const runLineAction = async (
    request: LineActivationRequestRow,
    action: "start_provisioning" | "action_required" | "activate",
  ) => {
    if (updatingBusinessId) return;

    const lineNumber = lineNumbers[request.businessId]?.trim() ?? "";
    if (action === "activate" && lineNumber.length < 10) {
      toast.error("Saisissez le numéro AlloClient attribué avant d'activer la ligne.");
      return;
    }

    setUpdatingBusinessId(request.businessId);
    try {
      const result =
        action === "activate"
          ? await updateLineRequest({
              data: { businessId: request.businessId, action, lineNumber },
            })
          : await updateLineRequest({
              data: { businessId: request.businessId, action },
            });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      await lineRequestsQuery.refetch();
    } catch {
      toast.error("La mise à jour de la demande de ligne a échoué.");
    } finally {
      setUpdatingBusinessId(null);
    }
  };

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
            ) : callsError ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center">
                  <p className="font-medium text-destructive">Impossible de charger les appels de démo.</p>
                  <p className="mt-1 text-xs text-muted-foreground">{callsError}</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetchCalls()}>Réessayer</Button>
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

      <section className="mt-10">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <Radio className="h-4 w-4" /> Téléphonie
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
          Demandes d'activation de ligne
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          File des clients ayant payé puis demandé un nouveau numéro ou le raccordement de leur
          numéro actuel. Le numéro technique de routage reste interne à AlloClient.
        </p>

        <div className="mt-5 rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Choix</TableHead>
                <TableHead>Raccordement</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Ligne AlloClient</TableHead>
                <TableHead className="min-w-[270px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineRequestsQuery.isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                    Chargement…
                  </TableCell>
                </TableRow>
              ) : lineRequestsError ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center">
                    <p className="font-medium text-destructive">Impossible de charger les demandes de ligne.</p>
                    <p className="mt-1 text-xs text-muted-foreground">{lineRequestsError}</p>
                    <Button size="sm" variant="outline" className="mt-3" onClick={() => void lineRequestsQuery.refetch()}>Réessayer</Button>
                  </TableCell>
                </TableRow>
              ) : lineRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                    Aucune demande de ligne pour le moment.
                  </TableCell>
                </TableRow>
              ) : (
                lineRequests.map((request) => (
                  <TableRow key={request.businessId}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {formatOptionalDate(request.submittedAt)}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{request.companyName || request.email || "Client"}</p>
                      {request.companyName && request.email ? (
                        <p className="text-xs text-muted-foreground">{request.email}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm">
                      {request.numberMode === "keep" ? (
                        <>
                          <p className="font-medium">Garde son numéro</p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {request.existingNumber || "—"}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-medium">Nouveau numéro</p>
                          <p className="text-xs text-muted-foreground">
                            Préfixe {request.requestedPrefix || "à définir"}
                          </p>
                        </>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {CONNECTION_LABEL[request.connectionMode ?? ""] ??
                        request.connectionMode ??
                        "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={lineStatusVariant(request.provisioningStatus)}>
                        {LINE_STATUS_LABEL[request.provisioningStatus] ?? request.provisioningStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {request.lineNumber || "Non attribuée"}
                    </TableCell>
                    <TableCell>
                      {request.provisioningStatus === "active" ? (
                        <span className="text-sm text-muted-foreground">Ligne active</span>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={updatingBusinessId === request.businessId}
                              onClick={() => void runLineAction(request, "start_provisioning")}
                            >
                              Prendre en charge
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={updatingBusinessId === request.businessId}
                              onClick={() => void runLineAction(request, "action_required")}
                            >
                              Action requise
                            </Button>
                          </div>
                          <div className="flex gap-2">
                            <Input
                              type="tel"
                              value={lineNumbers[request.businessId] ?? request.lineNumber ?? ""}
                              onChange={(event) =>
                                setLineNumbers((current) => ({
                                  ...current,
                                  [request.businessId]: event.target.value,
                                }))
                              }
                              placeholder={
                                request.requestedPrefix
                                  ? `${request.requestedPrefix} xx xx xx xx`
                                  : "01 23 45 67 89"
                              }
                              className="h-9 min-w-[150px] font-mono text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={updatingBusinessId === request.businessId}
                              onClick={() => void runLineAction(request, "activate")}
                            >
                              {updatingBusinessId === request.businessId ? "…" : "Activer"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}