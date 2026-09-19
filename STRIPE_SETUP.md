# Configuration Stripe — AlloClient

## 1. Produits et prix

Dans le Dashboard Stripe (**mode Test** d'abord), créez un produit par forfait :

| Forfait   | Prix mensuel | Prix annuel | Frais d'installation (paiement unique) |
| --------- | ------------ | ----------- | -------------------------------------- |
| Essentiel | 79 € / mois  | 790 € / an  | 49 €                                   |
| Boutique  | 149 € / mois | 1490 € / an | 99 €                                   |
| Volume    | 149 € / mois | 1490 € / an | 99 €                                   |

Chaque prix récurrent doit être en EUR. Les frais d'installation sont des prix **ponctuels**
(one-time) rattachés au même produit ou à un produit « Installation ».

Copiez chaque identifiant `price_…`.

## 2. Variables d'environnement

À ajouter dans **Project Settings → Secrets** (jamais dans le code ni dans le navigateur) :

```
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
STRIPE_PRICE_ESSENTIEL_MONTHLY
STRIPE_PRICE_ESSENTIEL_YEARLY
STRIPE_PRICE_BOUTIQUE_MONTHLY
STRIPE_PRICE_BOUTIQUE_YEARLY
STRIPE_PRICE_VOLUME_MONTHLY
STRIPE_PRICE_VOLUME_YEARLY
STRIPE_PRICE_SETUP_ESSENTIEL
STRIPE_PRICE_SETUP_BOUTIQUE
STRIPE_PRICE_SETUP_VOLUME
APP_URL
```

`APP_URL` = `https://alloclient.fr` en production.

## 3. Webhook

URL exacte à déclarer dans Stripe → **Developers → Webhooks → Add endpoint** :

```
https://alloclient.fr/api/public/stripe-webhook
```

(en préproduction : `https://project--3ee1c689-5da2-44fd-aeb7-b07f786476db-dev.lovable.app/api/public/stripe-webhook`)

Événements à sélectionner :

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_succeeded`
- `invoice.payment_failed`

Copiez le **Signing secret** (`whsec_…`) dans `STRIPE_WEBHOOK_SECRET`. La signature
`stripe-signature` est vérifiée avant toute écriture en base ; sans elle la requête renvoie 400.
Les identifiants d'événements sont stockés dans `stripe_webhook_events` (idempotence).

## 4. Customer Portal

Stripe → **Settings → Billing → Customer portal** : activez le portail, autorisez l'annulation et
la mise à jour du moyen de paiement, puis enregistrez. Le bouton « Gérer mon abonnement » de
`/dashboard/abonnement` ouvre ce portail.

## 5. Test mode puis live mode

1. En mode Test : carte `4242 4242 4242 4242`, date future, CVC libre.
2. Vérifiez que `/dashboard/abonnement` affiche le forfait, le statut et la prochaine échéance.
3. Vérifiez la réception des webhooks dans Stripe (200).
4. Passez en mode Live : recréez les produits/prix, recréez le webhook, remplacez
   `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` et tous les `STRIPE_PRICE_*` par les valeurs live.

## Sécurité

- Aucune clé Stripe ni `service_role` n'est exposée au navigateur.
- Aucun `price_id` ni montant n'est accepté depuis le client : le mapping plan + cycle → prix est
  fait côté serveur.
- Le paramètre `session_id` de l'URL n'est jamais une preuve de paiement : la session est vérifiée
  auprès de Stripe côté serveur.
- Aucune donnée de carte n'est collectée par AlloClient (Stripe Checkout uniquement).
