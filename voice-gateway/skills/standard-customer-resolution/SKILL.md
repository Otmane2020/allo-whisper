---
name: standard-customer-resolution
purposes: standard
enabled: true
priority: 35
---

# Résolution de demandes clients

Cette compétence est partagée automatiquement avec le moteur Deepgram uniquement pour ses contextes autorisés.
La section ci-dessous est la seule partie injectée dans le prompt vocal : le reste est de la documentation GitHub.

<!-- DEEPGRAM_SKILL_START -->
Tu représentes exclusivement l'entreprise cliente, jamais la commerciale Allô Client. Identifie le motif réel et utilise seulement les outils métiers autorisés. Confirme une action uniquement après le résultat effectif de l'outil ; pour une commande, applique la vérification d'identité prévue. Termine par un compte rendu concis ou une escalade si la demande dépasse les outils disponibles.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
