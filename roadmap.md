# AlloClient — feuille de route

## Phase 1 — démonstration SAV e-commerce (terminée)

- [x] Données de démonstration typées : commandes, suivis transporteurs, appels, dossiers SAV, scénarios
- [x] Positionnement « agent téléphonique connecté à la boutique et aux transporteurs »
- [x] Page d'accueil : héros, démo complète en 5 étapes, capacités, secteurs, échantillons de voix, différenciation, mise en place, calculateur de gains, témoignages, tarifs (installation + abonnement + minutes), FAQ
- [x] Espace client : vue d'ensemble, journal d'appels, commandes, dossiers SAV, configuration de l'agent, intégrations
- [x] Toutes les interactions fonctionnent côté client (démo, filtres, recherche de commande, formulaires, bascule mensuel/annuel)
- [x] Compilation sans erreur, toutes les routes répondent, aucune erreur console

## Phase 2 — à venir

- [ ] Authentification et espaces multi-boutiques (Lovable Cloud)
- [ ] Connexion réelle Shopify et WooCommerce (commandes, clients, suivis)
- [ ] API transporteurs : Colissimo, Chronopost, DPD, GLS, livraison 2 personnes
- [ ] Téléphonie et voix (Telnyx / Deepgram), historique d'appels réel
- [ ] Envoi réel des récapitulatifs SMS, e-mail et WhatsApp
- [ ] Paiement de l'installation et de l'abonnement (Stripe)
- [ ] Helpdesk et CRM : Zendesk, Crisp, agendas de livraison
- [ ] Cinq boutiques pilotes accompagnées

## Phase 2 (en cours)
- [x] Comptes clients (e-mail/mot de passe + Google), espace client protégé
- [x] Démo déplacée sur /demo
- [x] Pages légales : mentions légales, confidentialité, CGV
- [x] Connexions boutique Shopify / WooCommerce / PrestaShop (commandes, produits, pages) avec test de connexion et lecture en direct
- [x] Assistant IA connecté aux données boutique (OpenAI, repli Gemini)
- [x] Téléphonie réelle (Twilio) reliée à l'assistant : webhooks twilio-voice + twilio-process (Gather/Say), tables calls & call_messages, page Téléphonie avec appel test
- [ ] Paiements Stripe

## À faire
- [ ] Finaliser la connexion Twilio (connecteur) avec la clé API fournie
- [x] Secrets Twilio : ACCOUNT_SID, API_KEY_SID (SK...), API_KEY_SECRET
