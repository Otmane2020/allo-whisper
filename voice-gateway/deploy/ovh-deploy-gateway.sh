#!/usr/bin/env bash
# Déploiement du voice-gateway sur le VPS OVH (exécuté par GitHub Actions).
# Usage : bash ovh-deploy-gateway.sh <commit_sha>
# Ne touche jamais .env (hors TTS_SPEED), Asterisk, SIP ni la téléphonie.
DEPLOY_SHA="${1:?commit SHA requis}"
APP_DIR="${APP_DIR:-/root/voice-gateway}"
GW="${GW:-voice-gateway-gateway-1}"
AST="${AST:-voice-gateway-asterisk-1}"
exec </dev/null
set -euo pipefail
fail() { echo "::error::$*"; exit 1; }
COMPOSE="sudo docker compose -f $APP_DIR/docker-compose.yml"

sudo test -f "$APP_DIR/.env" || fail ".env production introuvable dans $APP_DIR (jamais recréé automatiquement)"
sudo test -f "$APP_DIR/docker-compose.yml" || fail "docker-compose.yml introuvable"

# 1. Extraction dans un dossier temporaire, puis remplacement complet de
#    src/ : aucun fichier obsolète ne peut survivre d'un déploiement à l'autre.
STAGE=$(mktemp -d)
tar -xzf /tmp/voice-gateway-deploy.tgz -C "$STAGE"
rm -f /tmp/voice-gateway-deploy.tgz
test -f "$STAGE/src/index.js" || fail "archive invalide"
test -f "$STAGE/skills/voice-natural-turns/SKILL.md" || fail "skills absents de l’archive"
sudo rm -rf "$APP_DIR/src.prev"
if sudo test -d "$APP_DIR/src"; then sudo mv "$APP_DIR/src" "$APP_DIR/src.prev"; fi
sudo cp -a "$STAGE/src" "$APP_DIR/src"
# Les skills doivent être atomiquement disponibles avant la reconstruction Docker.
sudo rm -rf "$APP_DIR/skills.prev"
if sudo test -d "$APP_DIR/skills"; then sudo mv "$APP_DIR/skills" "$APP_DIR/skills.prev"; fi
sudo cp -a "$STAGE/skills" "$APP_DIR/skills"
for f in package.json package-lock.json Dockerfile .dockerignore; do
  sudo cp "$STAGE/$f" "$APP_DIR/$f"
done
rm -rf "$STAGE"

# 2. Voix française Aura native : pas de resampling local qui modifie le pitch.
if sudo grep -q '^TTS_SPEED=' "$APP_DIR/.env"; then
  sudo sed -i 's/^TTS_SPEED=.*/TTS_SPEED=1.0/' "$APP_DIR/.env"
else
  printf '\nTTS_SPEED=1.0\n' | sudo tee -a "$APP_DIR/.env" >/dev/null
fi

# 3. Build du gateway seul ; BUILD_COMMIT invalide la couche src.
$COMPOSE build --build-arg BUILD_COMMIT="$DEPLOY_SHA" gateway

# 4. Recréation du gateway uniquement (--no-deps : Asterisk intact).
AST_ID_BEFORE=$(sudo docker inspect -f '{{.Id}}' "$AST" 2>/dev/null || true)
AST_START_BEFORE=$(sudo docker inspect -f '{{.State.StartedAt}}' "$AST" 2>/dev/null || true)
$COMPOSE up -d --no-deps --force-recreate gateway

# 5. Vérifications dans le conteneur final.
sleep 12
C="sudo docker exec $GW"
test "$(sudo docker inspect -f '{{.State.Running}}' "$GW")" = "true" || fail "gateway non démarré"
$C sh -c 'test "$BUILD_COMMIT" = "'"$DEPLOY_SHA"'"' || fail "BUILD_COMMIT du conteneur ≠ $DEPLOY_SHA"
$C sh -c 'test "$TTS_SPEED" = "1.0"' || fail "TTS_SPEED ≠ 1.0 dans le conteneur"
for f in agent-settings prospecting-skill call config tool-definitions mulaw-speed; do
  $C node --check "/app/src/$f.js" || fail "syntaxe invalide /app/src/$f.js"
done
check() { $C grep -q "$1" "/app/src/$2" || fail "absent du conteneur: '$1' dans $2"; echo "OK  $2: $1"; }
check "assistante commerciale IA chez Allô Client. Je vous appelle au sujet de vos appels clients." agent-settings.js
check "je peux avoir votre prénom et savoir en deux mots votre activité" agent-settings.js
check "Évite l'interrogatoire" agent-settings.js
check "Une seule question par tour" agent-settings.js
check "standard téléphonique autonome avec intelligence artificielle" prospecting-skill.js
check "j'imagine que" prospecting-skill.js
check "COMPÉTENCES DE PROSPECTION ACTIVÉES SELON LE PROSPECT" prospecting-skill.js
check "gemini-3.1-flash-lite" agent-settings.js
check "flux-general-multi" agent-settings.js
check "eager_eot_threshold" agent-settings.js
check "Prépare Deepgram en parallèle du pont Asterisk/RTP" call.js
check "aura-2-agathe-fr" tts-providers.js
# Contrôle sémantique réel : la synthèse prononce « intelligence artificielle »
# et le calendrier accepte une demande en attente sans adresse e-mail comprise.
$C node --input-type=module -e 'import { buildAgentSettings } from "/app/src/agent-settings.js"; const a = buildAgentSettings({}, "cold_prospecting").agent; const t = a.think.functions.find(f => f.name === "request_sales_demo"); if (!a.greeting.includes("assistante commerciale intelligence artificielle") || !t || t.parameters.required.includes("email") || !t.parameters.required.includes("preferred_date")) process.exit(1);' || fail "règles Olivia / réservation démo non validées dans le conteneur"

# Le catalogue doit exister dans l’image finale ET être chargé par Deepgram.
$C test -f /app/skills/cold-discovery/SKILL.md || fail "skills absents du conteneur"
$C node --input-type=module -e 'import { VOICE_SKILLS, buildVoiceSkillsPrompt } from "/app/src/voice-skills.js"; if (VOICE_SKILLS.length < 7 || !buildVoiceSkillsPrompt("cold_prospecting").includes("cold-discovery") || !buildVoiceSkillsPrompt("standard").includes("standard-customer-resolution") || buildVoiceSkillsPrompt("standard").includes("cold-discovery")) process.exit(1);' || fail "catalogue de skills Deepgram invalide"

# Le code du conteneur doit être identique octet par octet au dépôt.
for f in $(sudo find "$APP_DIR/src" -type f -name '*.js' -printf '%P\n'); do
  HOST_SUM=$(sudo sha256sum "$APP_DIR/src/$f" | cut -d' ' -f1)
  CT_SUM=$($C sha256sum "/app/src/$f" | cut -d' ' -f1)
  test "$HOST_SUM" = "$CT_SUM" || fail "src/$f diffère entre le dépôt et le conteneur"
done
echo "OK  /app/src identique au commit $DEPLOY_SHA"
for f in $(sudo find "$APP_DIR/skills" -type f -name "SKILL.md" -printf '%P\n'); do
  HOST_SUM=$(sudo sha256sum "$APP_DIR/skills/$f" | cut -d' ' -f1)
  CT_SUM=$($C sha256sum "/app/skills/$f" | cut -d' ' -f1)
  test "$HOST_SUM" = "$CT_SUM" || fail "skills/$f diffère entre le dépôt et le conteneur"
done
echo "OK  /app/skills identiques au commit $DEPLOY_SHA"

# 6. Santé : ARI + vrai handshake Deepgram Voice Agent + health endpoint.
ARI_OK=0
for i in $(seq 1 12); do
  LOGS=$(sudo docker logs "$GW" 2>&1 || true)
  if grep -q "ARI connecté" <<<"$LOGS"; then ARI_OK=1; break; fi
  sleep 5
done
test "$ARI_OK" = 1 || { tail -n 60 <<<"$LOGS"; fail "ARI connecté absent des logs"; }

DG_OK=0
for i in $(seq 1 12); do
  LOGS=$(sudo docker logs "$GW" 2>&1 || true)
  if grep -q "Deepgram Voice Agent prêt" <<<"$LOGS"; then DG_OK=1; break; fi
  if grep -q "Deepgram Voice Agent indisponible" <<<"$LOGS"; then break; fi
  sleep 2
done
test "$DG_OK" = 1 || { tail -n 80 <<<"$LOGS"; fail "handshake Deepgram Voice Agent non validé"; }

RESTARTS=$(sudo docker inspect -f '{{.RestartCount}}' "$GW")
test "$RESTARTS" = "0" || fail "gateway en boucle de redémarrage (RestartCount=$RESTARTS)"
PORT=$(sudo grep -E '^HEALTH_PORT=' "$APP_DIR/.env" | tail -1 | cut -d= -f2 || true)
HEALTH=$(curl -fsS "http://127.0.0.1:${PORT:-3000}/health") || fail "/health injoignable"
grep -q "\"build_commit\":\"$DEPLOY_SHA\"" <<<"$HEALTH" || fail "/health ne rapporte pas $DEPLOY_SHA"
grep -q "\"deepgram\":\"reachable\"" <<<"$HEALTH" || fail "/health ne rapporte pas Deepgram reachable"
grep -q "\"deepgram_ok\":true" <<<"$HEALTH" || fail "/health ne rapporte pas deepgram_ok=true"

# 7. Asterisk n'a pas été touché et reste healthy.
test "$(sudo docker inspect -f '{{.Id}}' "$AST")" = "$AST_ID_BEFORE" || fail "Asterisk a été recréé"
test "$(sudo docker inspect -f '{{.State.StartedAt}}' "$AST")" = "$AST_START_BEFORE" || fail "Asterisk a redémarré"
AST_HEALTH=$(sudo docker inspect -f '{{.State.Health.Status}}' "$AST")
test "$AST_HEALTH" = "healthy" || fail "Asterisk: $AST_HEALTH"
echo "OK  Asterisk healthy, non redémarré"

# 8. Trace du commit réellement déployé.
printf '%s\n' "$DEPLOY_SHA" | sudo tee "$APP_DIR/.deployed_commit" >/dev/null
echo "DEPLOYED $DEPLOY_SHA"
echo "$HEALTH"
sudo docker logs --tail=25 "$GW" 2>&1
