# AlloClient — feuille de route

## Phase 1 — démonstration SAV e-commerce (terminée)
- [x] Données de démo typées, landing, espace client, interactions, build propre

## Phase 2 — comptes, boutique, IA (en cours)
- [x] Auth (e-mail + Google), pages légales, connexions Shopify/Woo/PrestaShop, assistant IA
- [x] Téléphonie : webhooks passerelle vocale (voice-events), tables calls/call_messages, page Téléphonie
- [ ] Paiements Stripe

## Accueil téléphonique + musique d'attente (en cours)
- [ ] Table telephony_configs (par entreprise, RLS)
- [ ] Bucket privé hold-music + politiques RLS
- [ ] Bibliothèque de musiques d'attente libres de droits (générées)
- [ ] Section « Accueil téléphonique » dans /dashboard/agent (messages, voix, langue, vitesse, délai, attente, hors horaires, messagerie, transfert) avec Écouter (Deepgram TTS côté serveur), Enregistrer, Réinitialiser
- [ ] Section « Musique d'attente » : bibliothèque avec aperçu, aucune musique, import MP3/WAV (≤10 Mo, ≤5 min), volume, boucle, suppression
- [ ] Endpoint sécurisé /api/telephony/config/:businessId pour la passerelle Asterisk (secret partagé, URL signée de la musique)
- [ ] Vérifier l'erreur listLiveCalls (ID de fonction serveur obsolète après redémarrage)
