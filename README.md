# AlloClient AI Reception

Create AlloClient, a modern SaaS platform for AI phone customer service and smart receptionists ("Vos clients appellent. Votre IA répond."). Include a high-converting landing page with an interactive voice demo, audio samples, ROI calculator, and pricing, plus a complete client dashboard with call logs, transcripts, agent configuration (hours, FAQ, transfer numbers, voice settings), and integration controls.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://allo-whisper.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3ee1c689-5da2-44fd-aeb7-b07f786476db).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Resend : envoi et notifications des emails entrants

L'envoi des emails applicatifs passe par Resend dès que `RESEND_API_KEY` est configurée. Sans cette variable, le fournisseur Lovable existant reste utilisé. La notification administrateur des formulaires (support, activation de ligne, etc.) est envoyée à `ADMIN_NOTIFICATION_EMAIL`, qui vaut par défaut `benyahya.otmane@gmail.com`. Ces notifications de formulaires ne nécessitent **aucun webhook**.

Pour activer Resend, définir les secrets **uniquement dans les variables d'environnement serveur du déploiement** (pas dans GitHub ni dans les variables publiques `VITE_*`) :

| Variable | Utilisation |
| --- | --- |
| `RESEND_API_KEY` | Clé API Resend avec droit d'envoi et lecture des emails reçus |
| `RESEND_FROM_EMAIL` | Adresse d'expédition validée dans Resend, par ex. `notifications@alloclient.fr` |
| `RESEND_WEBHOOK_SECRET` | Secret de signature `whsec_...` créé avec le webhook |
| `ADMIN_NOTIFICATION_EMAIL` | Destinataire : `benyahya.otmane@gmail.com` |

Pour notifier chaque **vrai email entrant** reçu par Resend :

1. Dans [Resend](https://resend.com/domains), vérifier un domaine expéditeur et activer la **réception** sur le domaine ou sous-domaine destiné aux emails entrants. Resend fournit une adresse `@...resend.app` si aucun DNS n'est encore prêt.
2. Si `alloclient.fr` reçoit déjà des messages chez un autre fournisseur, **ne pas remplacer les MX du domaine racine** : utiliser un sous-domaine de réception (ex. `inbox.alloclient.fr`) ou garder la boîte actuelle et y régler un transfert.
3. Dans [Resend > Webhooks](https://resend.com/webhooks), ajouter l'URL de production `https://allo-whisper.lovable.app/api/public/resend-webhook` (ou la même route sur le domaine de production définitif). Cocher l'évènement **`email.received`** seulement.
4. Copier le **Signing Secret** du webhook dans `RESEND_WEBHOOK_SECRET`, puis redéployer/redémarrer le service côté serveur.
5. Envoyer un email de test à l'adresse entrante réellement configurée chez Resend : l'administrateur reçoit un email avec l'expéditeur, l'objet et un extrait du texte (les pièces jointes restent consultables dans Resend). Vérifier également un formulaire de support du site.

L'endpoint `/api/public/resend-webhook` valide le corps brut et la signature Svix (`svix-id`, `svix-timestamp`, `svix-signature`) avant toute action. Il récupère le corps via l'API Receiving de Resend puis envoie une notification avec une clé d'idempotence fondée sur l'identifiant du message pour limiter les doublons lors des tentatives répétées. Les erreurs temporaires renvoient un code 503 pour que Resend puisse retenter.

**Attention :** un webhook Resend ne surveille **pas** automatiquement une boîte Gmail ou une boîte hébergée chez un autre fournisseur : seuls les messages effectivement reçus par Resend déclenchent `email.received`. Ne pas déposer de vraie clé Resend dans le fichier `.env` suivi par Git.
