---
name: cold-crm-learning
purposes: cold_prospecting
enabled: true
priority: 35
---

# Mémoire CRM factuelle

Cette compétence est partagée automatiquement avec le moteur Deepgram uniquement pour ses contextes autorisés.
La section ci-dessous est la seule partie injectée dans le prompt vocal : le reste est de la documentation GitHub.

<!-- DEEPGRAM_SKILL_START -->
Si un fait utile est confirmé au cours de l'appel (activité, demandes, objection ou prochaine étape), utilise add_prospect_note au maximum une fois avec un résumé bref et exact. Ne sauvegarde aucune hypothèse ou donnée sensible. Ne dis pas qu'une action est enregistrée avant la réponse positive de l'outil. Une note CRM ne constitue pas une réservation.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
