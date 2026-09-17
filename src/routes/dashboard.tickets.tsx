import { Link, createFileRoute } from "@tanstack/react-router";
import { Ticket } from "lucide-react";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/dashboard/tickets")({
  head: () => ({
    meta: [
      { title: "Dossiers SAV — Espace client AlloClient" },
      {
        name: "description",
        content: "Les dossiers SAV ouverts automatiquement par votre agent pendant les appels.",
      },
      { property: "og:title", content: "Dossiers SAV — Espace client AlloClient" },
      { property: "og:description", content: "Suivi des réclamations, avaries, retours et rappels clients." },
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
          Ouverts automatiquement pendant l'appel, avec la commande concernée et la suite donnée.
        </p>
      </header>

      <div className="mt-6 rounded-2xl border bg-card p-10 text-center shadow-sm">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Ticket className="h-5 w-5" />
        </span>
        <p className="mt-4 font-display text-lg font-semibold">Aucun dossier SAV pour le moment</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Dès qu'un appel nécessitera un suivi (avarie, retour, réclamation), votre agent ouvrira le dossier ici.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild size="sm">
            <Link to="/dashboard/agent">Configurer les règles SAV</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/dashboard/telephone">Lancer un appel test</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
