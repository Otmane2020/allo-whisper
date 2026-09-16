import { createFileRoute } from "@tanstack/react-router";

import { LegalLayout } from "@/components/legal-layout";

export const Route = createFileRoute("/confidentialite")({
  head: () => ({
    meta: [
      { title: "Politique de confidentialité — AlloClient" },
      {
        name: "description",
        content:
          "Données collectées, finalités, durées de conservation et droits RGPD des appelants et des boutiques utilisant AlloClient.",
      },
      { property: "og:title", content: "Politique de confidentialité — AlloClient" },
      { property: "og:description", content: "Comment AlloClient traite les données d'appel et de boutique." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalLayout title="Politique de confidentialité" updated="16 septembre 2026">
      <h2>Données traitées</h2>
      <ul>
        <li>Compte client : e-mail, nom de la boutique, mot de passe chiffré.</li>
        <li>Connexion boutique : domaine, clés d'accès techniques, autorisations choisies (commandes, produits, pages).</li>
        <li>Appels : numéro appelant, horodatage, durée, transcription, résumé, référence de commande évoquée.</li>
      </ul>

      <h2>Finalités</h2>
      <p>
        Les données sont traitées pour répondre aux appels des clients de la boutique, retrouver une commande, ouvrir un
        dossier SAV, envoyer un récapitulatif et améliorer la qualité du service.
      </p>

      <h2>Accès aux données de la boutique</h2>
      <p>
        L'agent n'accède qu'aux ressources que vous autorisez explicitement dans la rubrique Intégrations : commandes,
        produits, pages d'information. Vous pouvez retirer une autorisation ou supprimer la connexion à tout moment ;
        l'accès cesse immédiatement.
      </p>

      <h2>Durée de conservation</h2>
      <p>
        Transcriptions et résumés d'appel : 12 mois par défaut. Données de compte : le temps de la relation
        contractuelle, puis suppression sous 30 jours après résiliation.
      </p>

      <h2>Sous-traitants</h2>
      <p>
        Hébergement et base de données au sein de l'Union européenne, fournisseurs de téléphonie, de transcription et de
        modèles de langage pour la génération des réponses. Aucun revente de données n'est effectuée.
      </p>

      <h2>Vos droits</h2>
      <p>
        Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation et
        d'opposition. Les demandes se font depuis votre espace client ou par e-mail auprès de l'éditeur.
      </p>

      <h2>Cookies</h2>
      <p>
        Le site utilise uniquement des cookies techniques nécessaires à l'authentification et à la sécurité de la
        session. Aucun cookie publicitaire n'est déposé.
      </p>
    </LegalLayout>
  );
}
