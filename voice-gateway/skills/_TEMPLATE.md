# Modèle : copier en skills/nouveau-skill/SKILL.md

Ce fichier est un modèle, non chargé par Deepgram tant qu'il n'est pas copié
dans un répertoire de nom valide et activé avec son frontmatter.

```md
---
name: nouveau-skill
purposes: cold_prospecting, public_prospecting
enabled: true
priority: 50
---

# Titre du skill

Explication de l'objectif, des conditions d'usage, des cas de test.

<!-- DEEPGRAM_SKILL_START -->
Dans ces deux parcours commerciaux seulement, adapte la réponse à la situation
réellement exprimée. Une seule question par tour, puis écoute.
<!-- DEEPGRAM_SKILL_END -->

## Tests d'acceptation

- Ne déclenche aucune action en dehors des outils autorisés.
- N'affirme jamais qu'une prise de rendez-vous est confirmée sans retour d'outil.
```

Valeurs possibles de `purposes` : `cold_prospecting`, `public_prospecting`,
`standard`, `onboarding_courtesy`. Le skill est injecté uniquement après un
nouveau déploiement du gateway et jamais par simple modification des docs.
