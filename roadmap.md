# AlloClient — feuille de route

## Repositionnement du 14 octobre 2026
- [x] Réécrire l'accueil et ajouter la mission : appels, actions autorisées, comptes rendus et exceptions humaines.
- [x] Actualiser les métadonnées publiques, le lien de mission et llms.txt sans changer les tarifs ni le fonctionnement.
- [x] Vérifier les textes, les contrôles de démo inchangés et l'affichage desktop/mobile : 4 tests réussis, compilation automatique OK, 5 largeurs sans débordement ; aucun appel réel déclenché.

## Marque blanche AlloClient
- [x] Retirer les mentions du fournisseur des écrans et des réponses IA, préserver les appels, puis vérifier.

## Phase 1 — démonstration SAV e-commerce (terminée)
- [x] Données de démo typées, landing, espace client, interactions, build propre

## Phase 2 — comptes, boutique, IA (en cours)
- [x] Auth (e-mail + Google), pages légales, connexions Shopify/Woo/PrestaShop, assistant IA
- [x] Téléphonie : webhooks passerelle vocale (voice-events), tables calls/call_messages, page Téléphonie
- [ ] Paiements Stripe

## Accueil téléphonique + musique d'attente (terminé)
- [x] Table telephony_configs (par entreprise, RLS) et bucket privé hold-music avec politiques RLS
- [x] Bibliothèque de 3 musiques d'attente libres de droits (générées, WAV 8 kHz mono)
- [x] Onglet « Téléphonie » dans /dashboard/agent : accueil, voix, langue, vitesse, délai (0/5/10/15 s), attente, hors horaires, messagerie, transfert — Écouter (Deepgram TTS côté serveur), Enregistrer, Réinitialiser
- [x] Musique d'attente : bibliothèque avec aperçu, aucune musique, import MP3/WAV (≤10 Mo, ≤5 min), volume, boucle, suppression
- [x] Endpoint sécurisé /api/telephony/config/:businessId (Bearer VOICE_GATEWAY_SECRET, URL signée 1 h) — 401 vérifié
- [x] Erreur listLiveCalls résolue (ID obsolète après redémarrage, disparue au rechargement)
- [ ] Conversion MP3/WAV → WAV mono 8 kHz : impossible dans le backend (pas de ffmpeg) ; Asterisk transcode lui-même

## Passerelle vocale OVH → Asterisk → Deepgram (code livré, déploiement en attente)
- [x] Migration 0003 : telephony_configs.ovh_number (index unique), calls.business_id, table gateway_status (RLS + grants)
- [x] Endpoint sécurisé /api/public/telephony/lookup (Bearer VOICE_GATEWAY_SECRET, comparaison 9 derniers chiffres) — 401 et 404 vérifiés
- [x] voice-events : événement gateway_status + business_id optionnel — remontée d'état vérifiée (200) avec compte réel
- [x] Champ « Ligne OVH » dans Configuration → Téléphonie (ovhNumber persisté)
- [x] Page /dashboard/passerelle : états Asterisk/OVH/Deepgram, dernier appel, diagnostics, test vocal Deepgram via micro (côté serveur)
- [x] voice-gateway/ : Asterisk PJSIP (enregistrement sip.ovh.fr, NAT, ARI/AMI, RTP 10000-10199), service Node ESM (ARI WebSocket, pont RTP 20 ms slin 8 kHz, Deepgram Voice Agent fr avec greeting client, barge-in, fonctions transfer_to_human/end_call, musique d'attente convertie ffmpeg, heartbeats vers voice-events), /health, Dockerfile + docker-compose (network_mode: host), install.sh (Docker/UFW/secrets ARI/AMI générés localement), .env.example (6 noms uniquement), README d'installation
- [x] 18 tests node:test passent (phone, rtp, logger/redact, alloclient URLs, agent-settings)
- [x] Logs passerelle filtrés : tout secret présent dans l'environnement est masqué
- [ ] Déploiement sur VPS public + enregistrement OVH réel : aucun vrai appel n'a encore été validé

## Interface centre d’appels
- [x] Interface du centre d’appels alignée sur la référence fournie, sans modifier la logique téléphonique
- [x] Aperçu vocal rétabli et messagerie vocale privée ajoutée aux réglages et au journal des appels
