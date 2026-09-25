import { createFileRoute } from "@tanstack/react-router";

import { LegalLayout } from "@/components/legal-layout";

export const Route = createFileRoute("/mentions-legales")({
  head: () => ({
    meta: [
      { title: "Mentions légales — AlloClient" },
      {
        name: "description",
        content: "Éditeur, hébergement, propriété intellectuelle et contact du service AlloClient, SAV téléphonique IA.",
      },
      { property: "og:title", content: "Mentions légales — AlloClient" },
      { property: "og:description", content: "Informations légales du service AlloClient." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LegalPage,
});

function LegalPage() {
  return (
    <LegalLayout title="Mentions légales" updated="25 septembre 2026">
      <h2>Éditeur du service</h2>
      <p>
        Le service AlloClient est édité par <strong>CallCenterAI Ltd</strong>.
        <br />
        Adresse : Suite 4, Piccadilly House, Manchester, M1 1AB, United Kingdom.
        <br />
        E-mail : <a href="mailto:contact@alloclient.fr">contact@alloclient.fr</a>
      </p>

      <h2>Directeur de la publication</h2>
      <p>Le représentant légal de CallCenterAI Ltd.</p>

      <h2>Contact</h2>
      <p>
        Toute demande relative au service AlloClient peut être adressée par e-mail à{" "}
        <a href="mailto:contact@alloclient.fr">contact@alloclient.fr</a>.
      </p>

      <h2>Hébergement</h2>
      <p>
        Les informations relatives aux prestataires d'hébergement et aux régions de traitement utilisées par le service
        sont communiquées conformément aux obligations applicables.
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        L'ensemble des éléments du site (marque, textes, interfaces, illustrations, code) est protégé. Toute
        reproduction ou représentation, totale ou partielle, sans autorisation écrite préalable est interdite.
      </p>

      <h2>Responsabilité</h2>
      <p>
        Les réponses formulées par l'agent téléphonique s'appuient sur les données transmises par la boutique connectée.
        L'exploitant de la boutique reste responsable de l'exactitude de son catalogue, de ses commandes et de ses
        conditions de vente.
      </p>
    </LegalLayout>
  );
}
