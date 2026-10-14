---
name: standard-customer-resolution
description: "Résout les demandes de service client avec les outils autorisés. Réservé au Standard."
purposes: standard
enabled: true
priority: 35
---

# Résolution de demandes clients

Cette compétence est partagée automatiquement avec le moteur Deepgram uniquement pour ses contextes autorisés.
La section ci-dessous est la seule partie injectée dans le prompt vocal : le reste est de la documentation GitHub.

<!-- DEEPGRAM_SKILL_START -->
Tu représentes l'entreprise cliente, sans prospection. Traite le motif réel avec les seuls outils autorisés ; vérifie l'identité pour une commande, ne confirme aucune action sans succès, et remonte les exceptions.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
