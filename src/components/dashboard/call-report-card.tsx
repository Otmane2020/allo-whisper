import { AlertCircle, CheckCircle2, ClipboardList, Clock3 } from "lucide-react";

import type { CallReport } from "@/lib/call-report";

export function CallReportCard({ report }: { report: CallReport }) {
  return (
    <section className="mt-4 space-y-3 rounded-xl border bg-secondary/25 p-4" aria-label="Compte rendu de l'appel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
          Compte rendu de fin d'appel
        </h3>
        {report.availability === "pending" ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" /> Après l'appel
          </span>
        ) : report.needsAttention ? (
          <span className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
            <AlertCircle className="h-3.5 w-3.5" /> Action à suivre
          </span>
        ) : report.availability === "ready" ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5" /> Rapport enregistré
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Rapport partiel</span>
        )}
      </div>
      {report.availability === "pending" ? (
        <p className="text-sm text-muted-foreground">Le compte rendu apparaîtra automatiquement à la fin de l'appel.</p>
      ) : (
        <div className="space-y-3 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Demande du client</p>
            <p className="mt-1 whitespace-pre-wrap break-words">{report.request ?? "Aucune demande précise identifiée dans les échanges enregistrés."}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Résultat</p>
            <p className="mt-1 whitespace-pre-wrap break-words">{report.outcome}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Actions confirmées</p>
            {report.actionsDone.length > 0 ? (
              <ul className="mt-1 space-y-1">
                {report.actionsDone.map((action, index) => (
                  <li key={index} className="flex items-start gap-2 break-words">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {action}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted-foreground">
                {report.availability === "partial"
                  ? "L'historique des actions n'est pas disponible pour cet appel."
                  : "Aucune action métier confirmée."}
              </p>
            )}
          </div>
          {report.actionsFailed.length > 0 ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Actions en échec</p>
              <ul className="mt-1 space-y-1">
                {report.actionsFailed.map((action, index) => (
                  <li key={index} className="break-words text-destructive">{action}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {report.nextSteps.length > 0 ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">À faire</p>
              <ul className="mt-1 list-inside list-disc space-y-1">
                {report.nextSteps.map((step, index) => <li key={index} className="break-words">{step}</li>)}
              </ul>
            </div>
          ) : report.availability === "ready" ? (
            <p className="text-xs text-muted-foreground">Aucune action de suivi signalée par la passerelle.</p>
          ) : null}
        </div>
      )}
    </section>
  );
}
