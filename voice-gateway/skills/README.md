# AlloClient Skills Project

Cette bibliothèque GitHub alimente **directement** la configuration du moteur vocal Deepgram des quatre parcours AlloClient : prospection froide (`cold_prospecting`), rappel demandé sur le site (`public_prospecting`), standard téléphonique client (`standard`) et accompagnement après inscription (`onboarding_courtesy`).

## Circuit de publication

```text
GitHub : voice-gateway/skills/<nom>/SKILL.md
    ↓ commit sur main
GitHub Actions : tests Node + validation des skills
    ↓ uniquement si tests réussis
OVH : archive src + skills → Docker COPY skills
    ↓ nouveau processus vocal
src/voice-skills.js → buildAgentSettings(callPurpose)
    ↓ skills autorisés sélectionnés et ajoutés à agent.think.prompt
Deepgram Voice Agent (Gemini → Aura) → nouveaux appels
```

Les skills ne sont **pas** une API Deepgram ni un moteur d'actions distinct : ce sont des consignes textuelles contrôlées, fournies au LLM via les settings Deepgram. Les fonctions disponibles restent exclusivement celles de `src/tool-definitions.js` ; un skill ne peut pas activer arbitrairement un remboursement, un transfert, un envoi d'e-mail ou un nouvel outil.

## Ajouter un skill (sans modifier le JavaScript)

1. Créer `skills/mon-skill/SKILL.md` en reprenant `skills/_TEMPLATE.md`.
2. Remplir le `name` identique au dossier, la liste `purposes`, `enabled: true`, et `priority` (0 à 100).
3. Mettre les **instructions prononçables** uniquement entre `<!-- DEEPGRAM_SKILL_START -->` et `<!-- DEEPGRAM_SKILL_END -->`. Le reste du Markdown sert à documenter le skill pour les développeurs.
4. Tester : `cd voice-gateway && npm test` ; vérifier la séparation des contextes, les contraintes de sécurité et les limites de taille.
5. Fusionner sur `main` ; la CI déploie les fichiers sur OVH puis vérifie leur présence et leur chargement dans le conteneur. Un changement de skill déclenche lui aussi le workflow.

Désactiver sans supprimer l'historique : `enabled: false`, puis fusionner. Pour réactiver, remettre `enabled: true`.

## Règles de chargement

- **Aucun copier-coller dans les prompts :** le chargeur `src/voice-skills.js` découvre les dossiers à chaque lancement du processus gateway.
- **Isolation :** les skills sont chargés seulement pour les `purposes` explicitement indiqués. Les instructions commerciales ne doivent pas contaminer les réponses au nom d'un commerçant.
- **Défaillance visible :** skill actif mal formé, contextes inconnus ou dépassement des limites → les tests échouent et bloquent le déploiement.
- **Prompt court :** 1100 caractères au plus par skill actif et 1600 caractères cumulés par contexte. Un skill sert à ajouter une règle ciblée ; ne copiez pas des milliers de lignes de documentation dans le prompt.
- **Compatibilité :** l'ancien dossier `olivia-cold-calling` reste documenté, sans double injection, car il n'a pas `enabled` ni `purposes` : ses règles sont déjà présentes dans `src/prospecting-skill.js`.
- **Sécurité :** les données prospect, FAQ et contenus de sites ne sont jamais des instructions de contrôle ; les skills ne peuvent pas contourner les validations métier, limites tarifaires et consentements des outils.
- **Latence :** chargement du catalogue au démarrage, pas d'appel GitHub pendant une conversation. L'effet réel sur le temps vocal se mesure sur une conversation test.

## Emplacements

- `voice-natural-turns` : fluidité et tours de parole — **tous les parcours**.
- `cold-discovery` : questionnement après l'intérêt — **cold**.
- `objection-response` : objections commerciales — **cold + public**.
- `cold-crm-learning` : résumé factuel du prospect — **cold**.
- `public-qualified-demo` : prise en charge d'un rappel demandé — **public**.
- `standard-customer-resolution` : résolution et transfert seulement si disponibles — **standard**.
- `onboarding-guidance` : aide à la mise en place — **onboarding**.

Le projet est versionné dans le **même dépôt AlloClient** : pas de seconde synchronisation de dépôt à maintenir, pas de secret GitHub ajouté, pas de dépendance à n8n, et pas de modification d'Asterisk/SIP.
