# Configuration Stripe — AlloClient

## 1. Produits et prix

Les produits et les prix sont créés automatiquement par AlloClient lors du premier paiement
(**mode Test** d'abord). Les clés de recherche Stripe sont stables, ce qui évite les doublons.

| Forfait   | Prix mensuel   | Prix annuel   | Minutes IA de réception | Installation |
| --------- | -------------- | ------------- | ------------------------ | ------------ |
| Essentiel | 9,99 € / mois  | 99,90 € / an  | 30 min                   | 49 € offerts |
| Pro       | 29,99 € / mois | 299,90 € / an | 180 min                  | 99 € offerts |
| Volume    | 59,99 € / mois | 599,90 € / an | 450 min                  | 99 € offerts |

Chaque prix récurrent est en EUR. L'annuel correspond à **10 mois facturés pour 12 mois
de service**. Les frais d'installation restent des prix **ponctuels**, mais sont actuellement
offerts.

Les nouveaux abonnements utilisent les lookup keys Stripe `v2`. Les anciens abonnements gardent
leur ancien Price Stripe : aucun client existant n'est migré ou refacturé automatiquement.
Les produits/prix gérés par AlloClient enregistrent aussi la métadonnée
`alloclient_included_minutes`.

Les appels sortants vers mobiles sont **séparés** des minutes IA incluses dans le forfait.
Le checkout propose par défaut **Réception seulement (0 €)** puis les packs ponctuels suivants :

| Pack mobile | Prix |
| --- | ---: |
| Réception seulement | 0 € |
| 30 min vers mobiles | 4,99 € |
| 1 h vers mobiles | 9,49 € |
| 2 h vers mobiles | 17,99 € |
| 4 h vers mobiles | 34,99 € |
| 10 h vers mobiles | 79,99 € |

Ces prix partent d'un coût opérateur observé autour de 0,081 €/minute et conservent une marge
dégressive sur les plus gros volumes. Le pack mobile est ajouté comme **prix ponctuel** à la
session Stripe d'abonnement ; il ne devient pas un abonnement séparé.

Les dépassements sont gérés par **recharges prépayées**, jamais par consommation illimitée non
facturée :

| Forfait | Recharge | Prix |
| --- | ---: | ---: |
| Essentiel | +30 min | 5,99 € |
| Pro | +100 min | 14,99 € |
| Volume | +300 min | 39,99 € |

Les recharges sont ponctuelles, créditées après confirmation Stripe et valables pour le mois
calendaire en cours. Le dashboard affiche le quota inclus, les recharges, les minutes utilisées,
le restant et les seuils 80 % / 100 %. À 100 %, les nouveaux appels IA sont bloqués jusqu'à une
recharge ou un passage au forfait supérieur.

Vous pouvez ensuite les consulter dans le catalogue Stripe. Il n'est pas nécessaire de copier les
identifiants `price_…`.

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
