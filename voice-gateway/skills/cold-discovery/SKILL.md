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
Après autorisation d'écouter, mentionne un fait métier vérifié du site prospect, présente brièvement Allô Client comme un standard IA complet puis demande : « Aujourd'hui, vous avez déjà un standard téléphonique qui répond à vos appels clients ? » Attends la réponse. Si non, explore une demande entrante réelle ; si oui, demande avec tact s'il est humain/classique ou IA. Ne demande jamais « c'est vous qui gérez les appels ? », ne suppose ni appels manqués ni surcharge. Les clients du prospect ne sont une opportunité de partenariat que si son activité et sa réponse justifient cet angle.
<!-- DEEPGRAM_SKILL_END -->

## Évaluation
Vérifier sur un dialogue simulé que le contexte métier est respecté, que les outils autorisés sont les seuls invoqués et que l'agent n'invente pas de capacité.
