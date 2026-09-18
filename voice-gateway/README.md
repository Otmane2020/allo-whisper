# AlloClient — Passerelle vocale

> Pour le nouveau parcours Deepgram STT → OpenRouter → Deepgram TTS, consulter [DEPLOYMENT.md](./DEPLOYMENT.md). La suite de cette page décrit le mode historique Voice Agent. La plage RTP de l'installation actuelle est 10000–20000 et le port RTP interne est 20002.

Chaîne complète de téléphonie IA :

```text
Appel vers votre numéro OVH SIP
  → Asterisk (PJSIP, enregistré sur sip.ovh.fr)
  → service Node.js temps réel (ARI + audio RTP)
  → Deepgram Voice Agent (écoute, réflexion, voix)
  → AlloClient (configuration, transcriptions, historique)
```

## Prérequis

- Un VPS avec **adresse IP publique** (OVH, Scaleway, Hetzner…) sous Ubuntu/Debian.
- Une ligne SIP OVH active et son mot de passe (défini dans l'espace OVH Telecom).
- Une clé API Deepgram.
- L'URL de votre instance AlloClient et le secret partagé `VOICE_GATEWAY_SECRET`
  (le même que celui enregistré dans AlloClient).
- Le numéro OVH renseigné dans **AlloClient → Configuration → Téléphonie** (carte « Ligne OVH »).

## Installation

```bash
sudo ./install.sh
```

Le script installe Docker, crée `.env`, génère localement les mots de passe
ARI/AMI, ouvre les ports UDP 5060 et 10000–10199, construit les conteneurs et
vérifie `/health`. Complétez ensuite `.env` avec vos propres valeurs :

```
OVH_SIP_USERNAME=        # ex : 0033185099115
OVH_SIP_PASSWORD=        # mot de passe SIP de la ligne OVH
OVH_SIP_SERVER=sip.ovh.fr
DEEPGRAM_API_KEY=        # clé Deepgram
ALLOCLIENT_API_URL=      # ex : https://allo-whisper.lovable.app
VOICE_GATEWAY_SECRET=    # secret partagé avec AlloClient
```

Puis relancez : `docker compose up -d`.

## Vérification

```bash
curl http://localhost:3000/health
```

Attendu : `asterisk_ari: true`, `ovh_registered: true`. La page
**Passerelle vocale** du tableau de bord AlloClient affiche ces mêmes états
grâce aux signaux de vie envoyés chaque minute. Faites ensuite un appel réel
vers le numéro OVH pour valider la chaîne de bout en bout.

## Sécurité

- Les secrets vivent uniquement dans `.env` sur le serveur, jamais dans Git ni
  dans le navigateur.
- Les journaux passent par un filtre qui masque tout secret, même en cas
  d'erreur inattendue.
- Les échanges avec AlloClient sont authentifiés par `VOICE_GATEWAY_SECRET`.

## Limites connues

- **Un seul appel simultané** : l'audio transite par un port RTP unique
  (12000). Pour plusieurs appels en parallèle, instancier une paire
  RTP/bridge par appel (évolution prévue).
- Le transfert humain compose un numéro unique (celui configuré dans
  AlloClient) via la ligne OVH.

## Développement

```bash
npm install
npm test
```
