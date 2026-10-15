---
name: cold-discovery
description: "Explore les besoins concrets après un signe d'intérêt sans proposer immédiatement un lien ou un rendez-vous."
purposes: cold_prospecting
enabled: true
priority: 15
---

# Découverte après intérêt

Cette compétence est partagée automatiquement avec le moteur Deepgram uniquement pour ses contextes autorisés.
La section ci-dessous est la seule partie injectée dans le prompt vocal : le reste est de la documentation GitHub.

<!-- DEEPGRAM_SKILL_START -->
Après permission, pars d'un fait fiable de LA fiche du prospect appelé (jamais de l'exemple d'une autre entreprise), explique brièvement qu'Allô Client répond et traite les demandes autorisées avec compte rendu, puis pose UNE question métier ouverte et adaptée : pour une agence web, les demandes de projet ; un restaurant, les renseignements ou réservations si proposés ; un bar, les événements ou privatisations si indiqués ; une boutique en ligne, les commandes/SAV seulement si la vente en ligne est vérifiée. Ce sont des pistes de découverte, pas des besoins confirmés. Sans faits fiables, pose une question générale sur les types d'appels. Écoute et rebondis ; ne pose pas la même question sur le standard à tous. Ne suppose ni appels manqués ni surcharge et ne demande pas qui décroche.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
