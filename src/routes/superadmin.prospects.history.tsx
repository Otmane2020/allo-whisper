import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { MessageSquareText, PhoneCall } from "lucide-react";

import { listProspectConversationHistory } from "@/lib/superadmin.functions";

export const Route = createFileRoute("/superadmin/prospects/history")({
  component: ProspectHistoryPage,
});

function ProspectHistoryPage() {
  const load = useServerFn(listProspectConversationHistory);
  const { data, isLoading } = useQuery({
    queryKey: ["prospect-conversation-history"],
    queryFn: () => load({ data: undefined }),
  });

  const calls = data?.calls ?? [];

  return (
    <div>
      <h1 className="font-display text-2xl font-bold">Historique des conversations prospects</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Transcriptions réelles d’Olivia pour les rappels de la landing page et la prospection.
      </p>

      <div className="mt-6 space-y-3">
        {isLoading ? (
          <div className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">
            Chargement…
          </div>
        ) : calls.length === 0 ? (
          <div className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">
            Aucune conversation enregistrée pour le moment.
          </div>
        ) : (
          calls.map((call) => (
            <details key={call.callSid} className="group rounded-2xl border bg-card">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-2 p-4">
                <span className="flex items-center gap-2 font-medium">
                  <PhoneCall className="h-4 w-4" />
                  {call.phone}
                </span>
                <span className="text-sm text-muted-foreground">
                  {new Date(call.startedAt).toLocaleString("fr-FR")}
                </span>
                <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                  {call.purpose === "cold_prospecting" ? "Prospection" : "Landing page"}
                </span>
                <span className="text-xs text-muted-foreground">{call.status}</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {call.durationSeconds != null ? `${call.durationSeconds} s · ` : ""}
                  {call.transcript.length} messages
                </span>
              </summary>

              <div className="border-t p-4">
                {call.summary ? (
                  <p className="mb-4 rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
                    {call.summary}
                  </p>
                ) : null}

                {call.transcript.length === 0 ? (
                  <p className="py-5 text-center text-sm text-muted-foreground">
                    Aucun message transcrit pour cet appel.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {call.transcript.map((message, index) => (
                      <div
                        key={`${call.callSid}-${index}`}
                        className={`flex ${message.role === "assistant" ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                            message.role === "assistant"
                              ? "rounded-tl-sm bg-secondary"
                              : "rounded-tr-sm bg-primary text-primary-foreground"
                          }`}
                        >
                          <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide opacity-70">
                            <MessageSquareText className="h-3 w-3" />
                            {message.role === "assistant" ? "Olivia" : "Prospect"}
                          </p>
                          <p className="whitespace-pre-wrap">{message.content}</p>
                          <p className="mt-1 text-[10px] opacity-60">
                            {new Date(message.createdAt).toLocaleTimeString("fr-FR")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </details>
          ))
        )}
      </div>
    </div>
  );
}
