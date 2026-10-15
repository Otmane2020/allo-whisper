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
Après permission, cite un fait vérifié du prospect, explique le standard IA puis pose UNE question métier ouverte et adaptée : agence web (projets), restaurant (réservations si proposées), boutique en ligne (commandes/SAV si confirmé). Sans fait fiable, demande les types d'appels. Écoute, ne suppose aucun besoin et ne demande pas systématiquement qui décroche.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
