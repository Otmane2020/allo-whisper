import { createFileRoute } from "@tanstack/react-router";

import { LegalLayout } from "@/components/legal-layout";

export const Route = createFileRoute("/cgv")({
  head: () => ({
    meta: [
      { title: "Conditions générales de vente — AlloClient" },
      {
        name: "description",
        content:
          "Conditions générales de vente d'AlloClient : installation, abonnement, minutes incluses, résiliation et engagements de service.",
      },
      { property: "og:title", content: "Conditions générales de vente — AlloClient" },
      { property: "og:description", content: "Installation, abonnement, minutes et résiliation du service AlloClient." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalLayout title="Conditions générales de vente" updated="2 novembre 2026">
      <h2>Objet</h2>
      <p>
        Les présentes conditions encadrent l'accès au service AlloClient : un agent téléphonique assisté par
        intelligence artificielle connecté à la boutique en ligne du client (Shopify, WooCommerce ou PrestaShop).
      </p>

      <h2>Éditeur et cocontractant</h2>
      <p>
        Le service AlloClient est édité et commercialisé par <strong>AlloClient</strong>, une solution proposée sous le nom commercial <strong>Evolvia</strong> (entreprise individuelle, RCS Bobigny 131 872 616).
        <br />
        Adresse : 5 rue Frantz Fanon, 93100 Montreuil, France.
        <br />
        E-mail : <a href="mailto:contact@alloclient.fr">contact@alloclient.fr</a>
      </p>

      <h2>Installation et abonnement</h2>
      <p>
        L'installation est facturée une seule fois, à la mise en service. L'abonnement mensuel comprend un volume de
        minutes indiqué dans l'offre choisie ; les minutes supplémentaires sont facturées au tarif affiché sur la page
        Tarifs.
      </p>

      <h2>Obligations du client</h2>
      <ul>
        <li>Fournir des accès boutique valides et limités aux ressources nécessaires.</li>
        <li>Tenir à jour ses conditions de retour, ses horaires et ses numéros de transfert.</li>
        <li>Informer ses clients de l'usage d'un agent automatisé lors des appels.</li>
      </ul>

      <h2>Disponibilité</h2>
      <p>
        Le service vise une disponibilité continue. En cas d'incident, les appels peuvent être transférés vers le numéro
        de secours défini dans la configuration de l'agent.
      </p>

      <h2>Résiliation</h2>
      <p>
        L'abonnement est sans engagement de durée : il peut être résilié à tout moment depuis l'espace client et prend
        fin à l'échéance de la période en cours. Les frais d'installation ne sont pas remboursables.
      </p>

      <h2>Responsabilité</h2>
      <p>
        L'éditeur d'AlloClient ne peut être tenu responsable des informations erronées provenant de la boutique ni des
        conséquences commerciales d'un appel. Les cas sensibles peuvent être transférés à l'interlocuteur humain
        configuré par le client lorsque ce transfert est disponible.
      </p>

      <h2>Droit applicable</h2>
      <p>Les présentes conditions sont soumises au droit français.</p>
    </LegalLayout>
  );
}
