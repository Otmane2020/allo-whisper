import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout } from "@/components/legal-layout";

export const Route = createFileRoute("/mentions-legales")({
  head: () => ({
    meta: [
      { title: "Mentions légales — AlloClient" },
      { name: "description", content: "Informations légales sur AlloClient, une solution proposée sous la marque Evolvia." },
      { property: "og:title", content: "Mentions légales — AlloClient" },
    ],
  }),
  component: LegalPage,
});

function LegalPage() {
  return (
    <LegalLayout title="Mentions légales" updated="2 novembre 2026">
      <h2>Éditeur du service</h2>
      <p>
        <strong>AlloClient</strong> est une solution commercialisée sous le nom commercial <strong>Evolvia</strong>.
        <br />
        Forme juridique : entreprise individuelle (EI).
        <br />
        Immatriculation : RCS Bobigny n° <strong>131 872 616</strong>.
        <br />
        Adresse de l'établissement : 5 rue Frantz Fanon, 93100 Montreuil, France.
        <br />
        Contact : <a href="mailto:contact@alloclient.fr">contact@alloclient.fr</a>.
      </p>

      <h2>Publication</h2>
      <p>
        La direction de la publication est assurée par l'exploitant de l'entreprise individuelle Evolvia.
      </p>

      <h2>Hébergement</h2>
      <p>
        Les coordonnées d'identification de l'hébergeur technique (dénomination, adresse et téléphone)
        doivent être complétées après confirmation du prestataire qui héberge le domaine public AlloClient.
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        Les contenus originaux, visuels, éléments graphiques et interfaces AlloClient sont protégés par
        les droits de propriété intellectuelle applicables. Toute reproduction sans autorisation est interdite,
        sous réserve des exceptions prévues par la loi.
      </p>

      <h2>Responsabilité</h2>
      <p>
        Les informations générées par les agents téléphoniques IA dépendent des instructions et des
        données mises à disposition par le client. Les décisions sensibles restent sous contrôle humain.
      </p>

      <h2>Protection des données</h2>
      <p>
        Pour consulter les traitements de données et exercer vos droits, reportez-vous à la
        <a href="/confidentialite"> politique de confidentialité</a> ou contactez
        <a href="mailto:contact@alloclient.fr"> contact@alloclient.fr</a>.
      </p>
    </LegalLayout>
  );
}
