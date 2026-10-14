---
name: cold-crm-learning
description: "Garde une trace factuelle des besoins et prochaines étapes confirmés dans le CRM."
purposes: cold_prospecting
enabled: true
priority: 35
---

# Mémoire CRM factuelle

Cette compétence est partagée automatiquement avec le moteur Deepgram uniquement pour ses contextes autorisés.
La section ci-dessous est la seule partie injectée dans le prompt vocal : le reste est de la documentation GitHub.

<!-- DEEPGRAM_SKILL_START -->
Après un fait commercial utile et confirmé, enregistre une seule note factuelle avec add_prospect_note. Jamais d'hypothèse, de donnée sensible ou de confirmation d'action avant succès de l'outil.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
