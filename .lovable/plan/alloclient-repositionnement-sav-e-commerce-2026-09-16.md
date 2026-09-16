# AlloClient — repositionnement SAV e-commerce

Nouvelle promesse : **l'agent téléphonique IA connecté à votre boutique et à vos transporteurs.** Niche de départ : e-commerçants avec des livraisons lourdes (meubles, électroménager, literie, pièces auto), donc beaucoup d'appels « où est ma commande ? ».

## 1. Nouveau discours sur la page d'accueil

- Titre : « Le service client téléphonique conçu pour les boutiques en ligne. »
- Sous-titre : retrouve la commande, vérifie le transporteur, explique un retard, ouvre un dossier SAV, transfère les cas sensibles.
- Bandeau logos/badges : Shopify, WooCommerce, Colissimo, Chronopost, DPD, GLS, transporteurs 2 personnes.
- Section « Ce que l'agent sait faire réellement » (7 capacités : recherche de commande, statut de livraison, conditions de retour, ouverture SAV, rendez-vous de livraison, transfert humain, récapitulatif SMS/e-mail/WhatsApp).
- Section « Pour qui » : les 5 secteurs de la niche, chacun avec son appel type.
- Section différenciation : installation en moins de 15 minutes, modèles par métier, intégrations françaises, tableau de bord métier, tarifs transparents, transfert humain fiable, accompagnement francophone, RGPD / hébergement UE.
- Les CTA restent « Tester une conversation » et « Voir la démo ».

## 2. La démo qui prouve la chaîne complète

Remplace la démo vocale générique par un parcours en 5 étapes visibles à l'écran, jouées en direct :

```text
Appel entrant → Identification client (numéro / n° de commande)
   → Recherche de commande (fiche boutique affichée)
   → Réponse transporteur (suivi + nouvelle date)
   → Action (SMS envoyé, ticket SAV créé, RDV modifié, transfert)
   → Résumé visible dans le tableau de bord
```

Quatre scénarios sélectionnables :
1. « Où est mon canapé ? » — retard transporteur, nouvelle date, SMS de confirmation.
2. « Mon lave-linge est arrivé abîmé » — ouverture d'un dossier SAV avec numéro de ticket.
3. « Je veux décaler ma livraison » — créneau modifié, confirmation.
4. « Je veux être remboursé » — réclamation sensible transférée à un humain.

Pendant l'appel, un panneau latéral affiche en temps réel la fiche commande trouvée (client, articles, transporteur, n° de suivi, statut, dates) puis les actions déclenchées. À la fin : bouton « Voir ce résumé dans le tableau de bord » qui ouvre l'appel correspondant dans l'espace client.

## 3. Tableau de bord orienté SAV

- Indicateurs revus : appels résolus sans humain, commandes retrouvées, tickets SAV ouverts, rendez-vous de livraison modifiés, taux de transfert.
- Journal d'appels enrichi : chaque appel porte un n° de commande, un transporteur, une action réalisée et un état de résolution ; filtres par motif (suivi, retour, avarie, RDV, réclamation) et par transporteur.
- Nouvelle page **Commandes** : recherche de commande comme l'agent la fait, avec fiche détaillée et historique des appels liés.
- Nouvelle page **Tickets SAV** : liste des dossiers ouverts par l'agent, priorité, statut, responsable.
- Page Configuration : modèles d'agent par métier, politique de retour, règles d'escalade (remboursement, avarie, client mécontent), canaux de récapitulatif (SMS, e-mail, WhatsApp).
- Page Intégrations regroupée en : Boutique (Shopify, WooCommerce), Transporteurs, Messagerie, Helpdesk, Développeur.

## 4. Tarifs

Trois offres avec frais d'installation affichés clairement : installation 49 à 99 € puis 79 à 149 €/mois selon les minutes incluses, minute supplémentaire au tarif affiché. Mention « 5 boutiques pilotes accompagnées » sur l'offre du milieu.

## 5. Données

Tout reste dans `src/lib/demo-data.ts`, enrichi : commandes, articles, transporteurs, événements de suivi, tickets SAV, rendez-vous de livraison, motifs d'appel. Les appels existants sont réécrits en scénarios e-commerce.

## Hors périmètre pour cette étape

Connexion réelle Shopify/WooCommerce, API transporteurs, téléphonie Telnyx/Deepgram, comptes et paiement : ce sont les phases suivantes, notées dans la feuille de route. L'objectif ici est une démonstration crédible et complète de bout en bout.
