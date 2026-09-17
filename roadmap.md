# AlloClient — feuille de route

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
