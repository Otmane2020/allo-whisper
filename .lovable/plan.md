# AlloClient — plateforme IA de réception téléphonique

Site vitrine haute conversion + espace client, en français, avec une identité visuelle propre (bleu nuit / vert signal, typographie moderne, pas de dégradé violet générique).

## 1. Page d'accueil (/)

- **Héros** : « Vos clients appellent. Votre IA répond. », promesse en une phrase, deux boutons (essai, démo), bandeau de confiance.
- **Démo vocale interactive** : simulation d'un appel entrant — l'utilisateur choisit un scénario (prise de rendez-vous, horaires, transfert), la conversation se déroule en bulles animées avec minuteur d'appel et bouton « raccrocher ».
- **Échantillons audio** : 3–4 extraits (voix féminine/masculine, FR/EN) avec lecteur, forme d'onde et transcription affichée.
- **Calculateur de ROI** : appels/mois, taux d'appels manqués, valeur moyenne d'un client, coût d'un standard humain → économies mensuelles, chiffre d'affaires récupéré, délai de rentabilité, mis à jour en direct.
- **Fonctionnalités**, **comment ça marche** (3 étapes), **témoignages**, **tarifs** (3 offres, mensuel/annuel), **FAQ**, pied de page.

## 2. Espace client (/dashboard)

- **Vue d'ensemble** : appels traités, taux de réponse, durée moyenne, rendez-vous pris, graphique d'activité, derniers appels.
- **Journal d'appels** (/dashboard/appels) : tableau filtrable (date, statut, numéro, durée, issue), fiche détaillée avec lecteur audio, transcription horodatée, résumé et étiquettes.
- **Configuration de l'agent** (/dashboard/agent) : identité et message d'accueil, horaires d'ouverture par jour, base de FAQ (ajout/suppression), règles de transfert vers numéros, réglages de voix (voix, débit, langue) avec aperçu.
- **Intégrations** (/dashboard/integrations) : agenda, CRM, messagerie, webhooks — activation, état de connexion, clé API.

## 3. Détails techniques

- TanStack Start, routes sous `src/routes`, layout d'espace client avec barre latérale.
- Design system étendu dans `src/styles.css` (jetons sémantiques), composants shadcn existants.
- Données de démonstration typées dans `src/lib/demo-data.ts` (appels, transcriptions, statistiques) — aucune base de données à ce stade.
- Formes d'onde et animations d'appel en CSS/SVG, pas de dépendance lourde.
- Métadonnées SEO propres par page (titre, description, Open Graph).

## 4. Hors périmètre pour l'instant

Comptes utilisateurs réels, téléphonie live, IA vocale connectée et paiements : à brancher dans un second temps si vous le souhaitez.
