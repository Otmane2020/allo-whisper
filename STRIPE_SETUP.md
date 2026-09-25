# Configuration Stripe — AlloClient

## 1. Produits et prix

Les produits et les prix sont créés automatiquement par AlloClient lors du premier paiement
(**mode Test** d'abord). Les nouveaux abonnements utilisent le catalogue Stripe **v3** afin de
ne jamais réutiliser les anciens Price. Les abonnements existants restent inchangés.

| Forfait | Prix mensuel | Prix annuel | Réception | Mobiles FR inclus | Recharge |
| --- | ---: | ---: | --- | ---: | ---: |
| Essentiel | 19,99 € / mois | 199,90 € / an | sans quota d'appels entrants | 30 min | +30 min : 8,99 € |
| Pro | 39,99 € / mois | 399,90 € / an | sans quota d'appels entrants | 120 min | +100 min : 24,99 € |
| Volume | 69,99 € / mois | 699,90 € / an | sans quota d'appels entrants | 300 min | +300 min : 64,99 € |

L'annuel correspond à **10 mois facturés pour 12 mois de service**. Les frais d'installation
restent des prix ponctuels mais sont actuellement offerts.

La logique de consommation est volontairement séparée :

- les **appels entrants** ne consomment pas le quota mobile ;
- les **appels sortants vers fixes français** ne consomment pas le quota mobile ;
- seuls les **appels sortants vers mobiles français (06/07)** consomment les minutes incluses ;
- à solde faible, la recharge automatique peut acheter le pack associé au forfait si le client
  l'a autorisée au checkout ;
- le client peut activer/désactiver cette option depuis `/dashboard/abonnement` ;
- si la recharge automatique est désactivée, une recharge manuelle reste disponible.

La recharge automatique utilise le moyen de paiement enregistré par Stripe avec l'abonnement.
AlloClient crée un PaymentIntent hors session uniquement lorsque le solde mobile passe sous le
seuil prévu, puis crédite `usage_recharges` **après succès du paiement**.

Les IDs internes `pack30`, `pack100` et `pack300` sont conservés pour rester compatibles avec la
migration `0013_usage_recharges.sql`; aucune nouvelle colonne Supabase n'est requise pour cette
grille. Les Price Stripe des abonnements utilisent des lookup keys `v3`.

Les métadonnées Stripe importantes sont :

- `alloclient_plan`
- `alloclient_kind`
- `alloclient_catalog_version = v3`
- `alloclient_included_mobile_minutes`
- `auto_recharge` sur l'abonnement

La réception dite illimitée signifie que le **nombre d'appels entrants n'est pas bloqué par le
quota de minutes mobiles**. Les limitations techniques du plan (notamment appels simultanés) et
l'usage professionnel normal restent applicables.


## 2. Variables d'environnement

À ajouter dans **Project Settings → Secrets** (jamais dans le code ni dans le navigateur) :

```
STRIPE_SECRET_KEY
STRIPE_PUBLISHABLE_KEY
STRIPE_WEBHOOK_SECRET
APP_URL
```

`APP_URL` = `https://alloclient.fr` en production.

`STRIPE_SECRET_KEY` active immédiatement Stripe Checkout. `STRIPE_WEBHOOK_SECRET` reste requis
avant la mise en production pour suivre correctement les renouvellements, échecs de paiement et
résiliations, mais son absence ne bloque pas un premier paiement de test.

`STRIPE_PUBLISHABLE_KEY` (`pk_test_…` en test ou `pk_live_…` en production) est la clé publique
utilisée uniquement pour afficher le formulaire Stripe intégré. Elle ne doit jamais être remplacée
par la clé secrète `sk_…`.

## 3. Webhook

URL exacte à déclarer dans Stripe → **Developers → Webhooks → Add endpoint** :

```
https://alloclient.fr/api/public/stripe-webhook
```

(en préproduction : `https://project--3ee1c689-5da2-44fd-aeb7-b07f786476db-dev.lovable.app/api/public/stripe-webhook`)

Événements à sélectionner :

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_succeeded`
- `invoice.payment_failed`

Copiez le **Signing secret** (`whsec_…`) dans `STRIPE_WEBHOOK_SECRET`. La signature
`stripe-signature` est vérifiée avant toute écriture en base ; sans elle la requête renvoie 400.
Les identifiants d'événements sont stockés dans `stripe_webhook_events` (idempotence).

## 4. Migration Supabase pour les recharges

Avant d'activer les recharges en production, exécutez
`drizzle/migrations/0013_usage_recharges.sql` dans le SQL Editor du Supabase natif Lovable.
Le checkout de recharge est volontairement refusé si cette table n'est pas disponible, afin de ne
jamais encaisser un paiement sans pouvoir créditer les minutes.

## 5. Customer Portal

Stripe → **Settings → Billing → Customer portal** : activez le portail, autorisez l'annulation,
la mise à jour du moyen de paiement et les **modifications d'abonnement**, puis enregistrez.
Le bouton « Gérer mon abonnement » ouvre le portail. Lorsqu'un client choisit un autre forfait sur
`/dashboard/abonnement`, AlloClient ouvre un flux Stripe `subscription_update_confirm` : Stripe
affiche le nouveau prix et le prorata éventuel avant confirmation, ce qui évite de créer un second
abonnement.

## 6. Test mode puis live mode

1. En mode Test : carte `4242 4242 4242 4242`, date future, CVC libre.
2. Vérifiez que `/dashboard/abonnement` affiche le forfait, le statut et la prochaine échéance.
3. Vérifiez la réception des webhooks dans Stripe (200).
4. Passez en mode Live : recréez le webhook puis remplacez `STRIPE_SECRET_KEY` et
   `STRIPE_WEBHOOK_SECRET` par leurs valeurs live. Le catalogue live sera créé automatiquement au
   premier paiement.

## Sécurité

- Aucune clé Stripe ni `service_role` n'est exposée au navigateur.
- Aucun `price_id` ni montant n'est accepté depuis le client : le mapping plan + cycle → prix est
  fait côté serveur.
- Le paramètre `session_id` de l'URL n'est jamais une preuve de paiement : la session est vérifiée
  auprès de Stripe côté serveur.
- Aucune donnée de carte n'est collectée par AlloClient (Stripe Checkout uniquement).
