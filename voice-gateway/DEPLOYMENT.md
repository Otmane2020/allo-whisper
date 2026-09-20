# Déploiement OpenRouter — état et procédure

## Architecture

OVH SIP → Asterisk ExternalMedia µ-law 8 kHz → Deepgram STT français → OpenRouter (primaire configurable, secours configurable, réponse locale) → Deepgram TTS → RTP. L'ancien Voice Agent reste disponible avec `VOICE_ENGINE=deepgram` pour éviter une activation sans clé. Le nouveau parcours nécessite `VOICE_ENGINE=openrouter`.

## Installation neuve Ubuntu 24.04

```bash
git clone https://github.com/Otmane2020/allo-whisper.git
cd allo-whisper/voice-gateway
cp .env.example .env
chmod 600 .env
nano .env
sudo ./install.sh
```

Renseignez les secrets uniquement dans ce fichier privé. Choisissez des identifiants de modèles actuellement disponibles chez OpenRouter : DeepSeek rapide sans raisonnement et secours rapide gratuit. Aucun identifiant n'est imposé ; disponibilité, gratuité et latence doivent être vérifiées avant activation. `OPENROUTER_TIMEOUT_MS=3500` borne le budget LLM, pas le délai complet STT/TTS/outils. Le catalogue est limité à cinq résultats, trois pour la comparaison préalable. Les outils ajoutent leur propre timeout court.

Ne remplacez pas le registrar/proxy SIP d'une ligne OVH déjà opérationnelle par une valeur générique. Ne lancez pas l'installation neuve sur votre VPS existant sans conserver sa configuration Asterisk et son `.env`. Déployez d'abord les fichiers de la passerelle, le Dockerfile et son package-lock, puis reconstruisez seulement gateway avec `docker compose up -d --build --no-deps gateway`. Faites une sauvegarde privée avant toute modification et attendez la fin des appels actifs.

## Voix (TTS)

Deepgram Aura-2 reste le fournisseur de voix par défaut et le seul entièrement vérifié en production (2 voix françaises : `aura-2-agathe-fr`, `aura-2-hector-fr`). `ELEVENLABS_API_KEY` est optionnel et n'active rien à lui seul : il ne prend effet que pour un business dont `agent_settings.ttsProvider` vaut `"eleven_labs"` **et** qui a renseigné `agent_settings.elevenLabsVoiceId`. Sans les deux, la passerelle reste silencieusement sur Deepgram. Ce chemin ElevenLabs est un best-effort non testé contre un vrai compte : validez-le en environnement de test avant de l'activer pour un client (voir `voice-gateway/src/tts-providers.js`).

## Interface et données

Publiez les routes AlloClient depuis Lovable après synchronisation GitHub. Les migrations `20260918081233_voice_tools_and_catalog.sql` et `20260918081537_voice_resource_import.sql` créent les tables et RPC isolées par entreprise. L'interface Commandes permet un import JSON de données réelles ; aucune synchronisation automatique boutique n'est encore fournie. Les stocks importés sont des instantanés, pas des garanties de disponibilité. L'identité de commande est stockée sous forme d'empreinte ; ne transmettez aucune donnée bancaire.

Chaque instance gateway possède un socket RTP et accepte un seul appel IA simultané : utiliser une instance et des ports distincts par ligne. Cette version n'est pas un trunk multi-lignes mutualisé. Le modèle actuel utilise le propriétaire comme business_id ; il ne propose pas encore plusieurs agents indépendants par entreprise.

## Réseau et sécurité

UFW : SSH 22/TCP, SIP configurable (5060/UDP), RTP configurable (10000–20000/UDP). RTP interne gateway : 20002/UDP, loopback uniquement. ARI/AMI : loopback. Fail2ban protège SSH avec journald. Ne publiez pas 3000 sur Internet : utilisez un proxy HTTPS filtré ou un chemin réseau privé pour le rappel. `/originate`, `/diagnostics` et les outils exigent le secret partagé. Les journaux sont filtrés et limités à 3 × 10 Mo par conteneur. Remplacez les secrets précédemment exposés, sans les coller dans un chat.

## Vérifications

```bash
docker compose config --quiet
docker compose ps
docker compose logs --tail=100
docker compose exec asterisk asterisk -rx 'pjsip show registrations'
docker compose exec asterisk asterisk -rx 'pjsip show endpoints'
curl --fail http://127.0.0.1:3000/health
```

Les services externes valent `unknown` tant qu'aucune connexion réelle récente n'a réussi ; `reachable` n'est pas simulé. Un HTTP 200 ne prouve pas que tous les services sont opérationnels. Après activation, vérifier aussi `voice_engine=openrouter`.

## Simulation explicite (aucun téléphone appelé)

Depuis le dossier gateway, avec Node 22 et `npm ci` :

```bash
node --env-file=.env simulate.js --text 'Quels produits avez-vous ?'
node --env-file=.env simulate.js --audio question.wav
ffmpeg -f mulaw -ar 8000 -ac 1 -i simulation-response.mulaw simulation-response.wav
npm test
```

La simulation appelle les API réelles et inscrit un appel `simulation-…` dans l'historique. Avec `--text`, elle ne teste pas STT ; avec `--audio`, STT est REST, pas le streaming RTP. Elle ne teste ni SIP, ni NAT, ni interruption en conditions téléphoniques. Supprimez les fichiers locaux contenant de l'audio personnel après vérification.

## Validation restante

Une validation réelle exige les clés privées, les modèles activés, les nouvelles routes publiées et un appel entrant sur le VPS. Vérifier accueil audible, temps jusqu'au premier son, tours de parole, interruption, catalogue, vérification d'identité commande, transfert refusé/réussi, rappel et historique. Ne pas conclure sur la qualité sonore à partir des seuls paquets RTP. Docker Compose peut être vérifié sans daemon, mais la construction des images exige Docker actif.
