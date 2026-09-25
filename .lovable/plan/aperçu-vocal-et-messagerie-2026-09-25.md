# Aperçu vocal et messagerie

## Résultat attendu
- Rétablir l’écoute des messages d’accueil et d’attente sans exposer de clé.
- Ajouter la messagerie vocale directement dans « Accueil et attente » du centre d’appels.
- Permettre d’activer la messagerie, personnaliser son annonce et écouter un aperçu.
- Faire enregistrer le message de l’appelant lorsque personne ne répond ou hors horaires, puis l’afficher dans l’historique du compte.

## Mise en œuvre
- Diagnostiquer la configuration du service vocal côté serveur et corriger l’appel d’aperçu avec un message d’erreur précis si le fournisseur refuse la requête.
- Étendre la configuration téléphonique et son stockage sécurisé avec les réglages de messagerie.
- Ajouter les contrôles de messagerie dans le panneau intégré du centre d’appels, sans fenêtre surgissante et sans masquer la barre latérale.
- Relier la passerelle à l’enregistrement vocal, au stockage privé et à l’événement associé à l’appel.
- Ajouter les tests de régression, appliquer la migration nécessaire et vérifier le parcours dans l’interface.

## Détails techniques
- Les clés restent exclusivement côté serveur.
- Les enregistrements sont privés et accessibles uniquement à leur entreprise.
- Les erreurs du service vocal ne sont pas masquées par un faux succès.
