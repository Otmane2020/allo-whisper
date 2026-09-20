import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Headphones, MessageSquareText, Ticket } from "lucide-react";

export const Route = createFileRoute("/dashboard/tickets")({
  head: () => ({
    meta: [
      { title: "Dossiers SAV — Espace client AlloClient" },
      {
        name: "description",
        content: "Les dossiers SAV ouverts automatiquement par votre agent pendant les appels.",
      },
      { property: "og:title", content: "Dossiers SAV — Espace client AlloClient" },
      {
        property: "og:description",
        content: "Suivi des réclamations, avaries, retours et rappels clients.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TicketsPage,
});

function TicketsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Dossiers SAV</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Retrouvez ici les demandes nécessitant le suivi de votre équipe.
        </p>
      </header>

      <div className="mt-6 overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="p-8 text-center sm:p-12">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/15 via-accent to-background text-primary shadow-sm">
            <Ticket className="h-6 w-6" strokeWidth={1.7} />
          </span>
          <p className="mt-5 font-display text-xl font-semibold">Aucun dossier SAV ouvert</p>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
            La création automatique de dossiers n'est pas encore activée. En attendant, les demandes
            de retour, d'avarie ou de réclamation restent consultables dans l'historique des appels
            et peuvent être transférées à votre équipe.
          </p>
        </div>

        <div className="grid border-t bg-secondary/30 sm:grid-cols-2 sm:divide-x">
          <Link
            to="/dashboard/agent"
            className="group flex items-center gap-3 border-b p-5 transition-colors hover:bg-background sm:border-b-0"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-background text-primary shadow-sm">
              <MessageSquareText className="size-4.5" />
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-sm font-semibold">Préparer les réponses SAV</span>
              <span className="block text-xs text-muted-foreground">
                Retours, avaries et réclamations
              </span>
            </span>
            <ArrowRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/dashboard/appels"
            className="group flex items-center gap-3 p-5 transition-colors hover:bg-background"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-background text-primary shadow-sm">
              <Headphones className="size-4.5" />
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-sm font-semibold">Consulter les appels</span>
              <span className="block text-xs text-muted-foreground">
                Transcriptions et demandes clients
              </span>
            </span>
            <ArrowRight className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
