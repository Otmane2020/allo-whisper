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
    <LegalLayout title="Mentions légales" updated="16 septembre 2026">
      <h2>Éditeur du service</h2>
      <p>
        AlloClient est un service de service client téléphonique assisté par intelligence artificielle destiné aux
        boutiques en ligne. Les coordonnées complètes de l'éditeur (raison sociale, forme juridique, capital, SIREN,
        adresse du siège, numéro de TVA) doivent être renseignées par l'exploitant du service avant sa mise en
        production commerciale.
      </p>

      <h2>Directeur de la publication</h2>
      <p>Le représentant légal de la société éditrice.</p>

      <h2>Contact</h2>
      <p>
        Toute demande relative au service peut être adressée par e-mail à l'adresse de contact indiquée dans votre
        espace client, rubrique Configuration.
      </p>

      <h2>Hébergement</h2>
      <p>
        L'application, la base de données et les enregistrements associés sont hébergés au sein de l'Union européenne
        par les prestataires d'infrastructure du service.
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
