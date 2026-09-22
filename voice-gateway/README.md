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

## Contextes vocaux (`callPurpose`)

Olivia n'est jamais la même personne selon le contexte de l'appel. Le paramètre
`callPurpose`, transmis à `buildAgentSettings(config, callPurpose)`
(`src/agent-settings.js`), sélectionne un contexte parmi quatre — **isolés au
niveau du code**, pas seulement par quelques phrases dans un prompt partagé :

| `callPurpose`          | Qui parle                                   | Déclenché par                                                   | Outils exposés |
|------------------------|----------------------------------------------|------------------------------------------------------------------|-----------------|
| `public_prospecting`   | Olivia, commerciale AlloClient               | Un visiteur de `alloclient.fr` demande à être rappelé (landing)  | `get_sales_calendar_availability`, `request_sales_demo`, `end_call` |
| `cold_prospecting`     | Olivia, commerciale AlloClient (outbound)    | Campagne de prospection Super Admin (le prospect n'a rien demandé) | + `update_prospect_status`, `add_prospect_note`, `schedule_sales_callback`, `mark_do_not_contact` |
| `standard` (défaut)    | L'agent du **client AlloClient** (nom/voix configurés) | Appel entrant sur la ligne OVH d'une entreprise cliente | `search_pages`, `search_catalog`, `get_product`, `check_stock`, `get_order_status`, `create_callback_request`, `create_customer_appointment`, `transfer_to_human`, `end_call` |
| `onboarding_courtesy`  | Olivia, appel de bienvenue                   | Juste après l'inscription d'un commerçant (pas de vente, pas de SAV) | `end_call` |

### Pourquoi c'est strictement séparé

Chaque contexte a **son propre prompt système** (`PUBLIC_PROSPECTING_PROMPT`,
`COLD_PROSPECTING_PROMPT`, `STANDARD_PROMPT`, `ONBOARDING_COURTESY_PROMPT`),
sa propre phrase d'accueil (`greeting`, prononcée automatiquement par Deepgram
avant que le LLM ne parle) et sa propre liste d'outils
(`toolsForPurpose(purpose)` dans `src/tool-definitions.js`). Un morceau de
texte partagé (`SHARED_CORE`) ne contient que des règles de comportement
neutres (structure de conversation, silence, règle « jamais de confirmation
avant succès de l'outil », interdictions de phrases robotiques) — **jamais**
d'identité ni de références commerciales à AlloClient.

Règle non négociable : **le contexte `standard` ne représente jamais AlloClient**.
Olivia y devient `{{agent_name}}` de `{{company_name}}` (l'entreprise cliente),
ne vend rien, et si on lui demande si elle est une IA elle répond au nom de
l'entreprise cliente, pas d'AlloClient. C'est vérifié par un test négatif
(`test/agent-settings.test.js` : le prompt Standard ne doit jamais contenir
`"Tu es Olivia"`).

Chaque contexte interdit aussi de prétendre à un lien qui n'existe pas :
- `public_prospecting` peut dire que la personne a demandé l'appel (c'est vrai).
- `cold_prospecting` a l'interdiction explicite de laisser entendre que le
  prospect a demandé quoi que ce soit.
- Aucun des deux ne doit jamais s'annoncer spontanément comme « agent IA »,
  « intelligence artificielle » ou « robot » — uniquement si on le lui demande
  directement, et alors avec une réponse honnête et brève.

### Contrat des tools côté application

Les tools vocaux passent par `POST /api/public/telephony/tools`
(`src/routes/api/public/telephony/tools.ts` côté app), authentifié par
`VOICE_GATEWAY_SECRET`. La validation (`src/lib/voice-tool-validation.ts`)
refuse tout appel d'outil qui n'est pas dans la liste autorisée pour le
`call_purpose` donné (`ALLOWED_BY_PURPOSE`), et exige un `prospect_id` pour
`cold_prospecting`. Le sentinel `00000000-0000-0000-0000-000000000000` sert de
`business_id` pour les appels commerciaux AlloClient sans entreprise cliente
réelle (Landing et Cold).

Règle absolue dans les trois contextes : jamais de confirmation orale
(« c'est enregistré », « votre rendez-vous est confirmé »…) avant que le tool
correspondant ait renvoyé un succès. Voir `SILENCE ET INCOMPRÉHENSION` et
`RÈGLE ABSOLUE SUR LES ACTIONS` dans chaque prompt.

### Origination pour la prospection à froid

`src/call-context.js` encode/décode les arguments d'origination Asterisk :

```
inbound,<numéro appelé>,cold_prospecting,_,<prospectId>
```

Le `_` est un sentinel pour « pas de `business_id` » (`buildInboundAppArgs`/
`parseInboundAppArgs`). Ne pas changer ce format sans mettre à jour les deux
côtés (gateway + app) en même temps.

### Deepgram Flux v2 (STT)

Les trois contextes commerciaux et `standard` utilisent tous :

```js
listen: {
  provider: {
    type: "deepgram",
    version: "v2",
    model: "flux-general-multi",
    language_hints: ["fr"],
    smart_format: false,
  },
}
```

**Ne jamais réintroduire `agent.language`** avec Flux v2 : Deepgram renvoie
alors `INVALID_SETTINGS` (« Cannot specify agent.language when using the
Deepgram V2 (Flux) listen API »). C'est testé explicitement
(`settings.agent.language === undefined` dans
`test/agent-settings.test.js`). Un ancien modèle `nova-3` sur `listen`
provoquait aussi `FAILED_TO_START_LISTENING` — ne pas y revenir.

`smart_format: false` est intentionnel : `smart_format: true` laissait Flux
reformater une référence de commande orale (ex. « zéro-zéro-sept-huit ») en
date avant même que le LLM ne la reçoive. Les prompts `standard` demandent en
plus explicitement de traiter toute référence comme un identifiant littéral
(lettres/chiffres/tirets), de la faire dicter caractère par caractère en cas
de doute, et le tool `get_order_status` porte la même consigne dans sa
description de paramètre.

### Prononciation de la marque

Deepgram Aura prononce mieux **« Allo Client »** écrit en deux mots que
« AlloClient » collé (qui produisait un allongement de syllabe étrange à
l'oral). Tous les prompts parlés (`SHARED_CORE`, `AI_OBJECTIONS`, greetings)
utilisent donc « Allo Client » ; seul le nom de domaine `alloclient.fr` (non
prononcé tel quel, juste mentionné comme référence textuelle) garde l'écriture
collée. Un post-traitement audio qui accélérait la voix de 1,3× a aussi été
retiré (`src/call.js`, `wireDeepgram`) : il déformait les fins de mots et
aggravait ce problème de prononciation.

### Tester les trois contextes sans passer d'appel réel

```bash
npm test
```

Pour inspecter concrètement ce que chaque contexte donnerait (greeting,
prompt, outils), sans déclencher d'appel :

```js
import { buildAgentSettings } from "./src/agent-settings.js";

for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
  const settings = buildAgentSettings({ company_name: "Entreprise Test" }, purpose);
  console.log(purpose, settings.agent.greeting, settings.agent.think.functions.map((f) => f.name));
}
```

Pour une vérification encore plus poussée (ce que Deepgram va réellement
prononcer), on peut ouvrir une vraie session WebSocket Deepgram Voice Agent
depuis le serveur avec ces `settings` et lire les événements
`ConversationText` — cela confirme le texte exact sans décrocher un téléphone
ni dépenser un appel. La clé `DEEPGRAM_API_KEY` reste alors dans
l'environnement du conteneur, jamais exposée en dehors.

## Déploiement sur le VPS de production

⚠️ `/root/voice-gateway` sur le VPS **n'est pas un dépôt Git** — ce n'est pas
un `git pull`. Le déploiement se fait fichier par fichier :

```bash
# Depuis une machine avec accès SSH à ubuntu@<ip-du-vps> :
scp src/agent-settings.js src/call.js src/tool-definitions.js \
  ubuntu@<ip-du-vps>:/tmp/

ssh ubuntu@<ip-du-vps>
sudo cp /root/voice-gateway/src/agent-settings.js \
  /root/voice-gateway/src/agent-settings.js.bak-$(date +%Y%m%d-%H%M%S)
sudo cp /tmp/agent-settings.js /tmp/call.js /tmp/tool-definitions.js \
  /root/voice-gateway/src/

# Valider la syntaxe dans l'image réelle avant de reconstruire :
sudo docker run --rm -v /root/voice-gateway/src:/app/src:ro \
  voice-gateway-gateway node --check /app/src/agent-settings.js

sudo docker compose -f /root/voice-gateway/docker-compose.yml build gateway
sudo docker compose -f /root/voice-gateway/docker-compose.yml up -d gateway
sudo docker compose -f /root/voice-gateway/docker-compose.yml ps
sudo docker compose -f /root/voice-gateway/docker-compose.yml logs --since=2m gateway
```

Toujours garder un backup horodaté avant d'écraser un fichier en prod, et
vérifier que les deux conteneurs (`asterisk`, `gateway`) repassent `healthy`
avec `ARI connecté` dans les logs avant de considérer le déploiement réussi.
Ne jamais déclencher d'appel téléphonique automatiquement pendant un test :
utiliser la vérification par `buildAgentSettings` ou une session Deepgram
simulée décrites ci-dessus.

**Piège fréquent** : si plusieurs personnes/outils déploient sur ce VPS en
parallèle sans que ce dépôt Git ne soit la source unique de vérité, un
déploiement peut en écraser un autre silencieusement (les deux `scp`
réussissent, aucune erreur). Avant de redéployer, vérifier ce qui tourne
réellement en prod :

```bash
ssh ubuntu@<ip-du-vps> "sudo grep -n 'greeting:' /root/voice-gateway/src/agent-settings.js"
```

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
