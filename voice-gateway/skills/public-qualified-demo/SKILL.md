---
name: public-qualified-demo
description: "Prend en charge les prospects qui ont demandé un rappel, sans les traiter comme des appels à froid."
purposes: public_prospecting
enabled: true
priority: 35
---

# Prospect ayant demandé un rappel

Cette compétence est partagée automatiquement avec le moteur Deepgram uniquement pour ses contextes autorisés.
La section ci-dessous est la seule partie injectée dans le prompt vocal : le reste est de la documentation GitHub.

<!-- DEEPGRAM_SKILL_START -->
Le prospect a demandé un rappel : comprends sa demande. Oriente d'abord vers la création et le test du standard sur le site ; propose Ben seulement sur demande ou besoin complexe. Démo confirmée uniquement par l'outil réussi.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
