#!/usr/bin/env bash
set -euo pipefail
exec </dev/null

APP_DIR="$APP_DIR"
GW="$GW"
AST="$AST"
PUBLIC_IP="$PUBLIC_IP"
ARCHIVE="$ARCHIVE"
[ -n "$APP_DIR" ] || APP_DIR=/root/voice-gateway
[ -n "$GW" ] || GW=voice-gateway-gateway-1
[ -n "$AST" ] || AST=voice-gateway-asterisk-1
[ -n "$PUBLIC_IP" ] || { echo "::error::PUBLIC_IP requis"; exit 1; }
[ -n "$ARCHIVE" ] || ARCHIVE=/tmp/alloclient-webrtc-deploy.tgz
COMPOSE="sudo docker compose -f $APP_DIR/docker-compose.yml"
BACKUP="/tmp/alloclient-webrtc-backup-$$"
STAGE="/tmp/alloclient-webrtc-stage-$$"
SUCCESS=0

fail() { echo "::error::$*" >&2; exit 1; }
cleanup() { sudo rm -rf "$BACKUP" 2>/dev/null || true; rm -rf "$STAGE"; }
rollback() {
  if [ "$SUCCESS" = "1" ] || [ ! -d "$BACKUP" ]; then cleanup; return; fi
  echo "::warning::Restauration de la configuration téléphonie précédente."
  if [ -d "$BACKUP/asterisk" ]; then
    sudo rm -rf "$APP_DIR/asterisk"
    sudo cp -a "$BACKUP/asterisk" "$APP_DIR/asterisk"
  fi
  [ ! -f "$BACKUP/docker-compose.yml" ] || sudo cp "$BACKUP/docker-compose.yml" "$APP_DIR/docker-compose.yml"
  [ ! -f "$BACKUP/.env" ] || sudo cp "$BACKUP/.env" "$APP_DIR/.env"
  $COMPOSE build asterisk >/dev/null 2>&1 || true
  $COMPOSE up -d --no-deps --force-recreate asterisk >/dev/null 2>&1 || true
  $COMPOSE up -d --no-deps --force-recreate gateway >/dev/null 2>&1 || true
  cleanup
}
trap rollback EXIT

sudo test -f "$APP_DIR/.env" || fail ".env production introuvable"
sudo test -f "$APP_DIR/docker-compose.yml" || fail "docker-compose.yml production introuvable"
test -f "$ARCHIVE" || fail "archive de déploiement absente"

HEALTH_PORT="$(sudo awk -F= '/^HEALTH_PORT=/{print $2}' "$APP_DIR/.env" | tail -1)"
[ -n "$HEALTH_PORT" ] || HEALTH_PORT=3000
ACTIVE="$(curl -fsS "http://127.0.0.1:$HEALTH_PORT/health" 2>/dev/null | python3 -c 'import json,sys; print(int(json.load(sys.stdin).get("active_calls",0)))' 2>/dev/null || echo 0)"
[ "$ACTIVE" = "0" ] || fail "Un appel est en cours ($ACTIVE). Asterisk reste intact."

sudo apt-get update -qq
sudo apt-get install -y --no-install-recommends python3-venv ca-certificates >/dev/null
if [ ! -x /opt/alloclient-certbot/bin/certbot ]; then sudo python3 -m venv /opt/alloclient-certbot; fi
sudo /opt/alloclient-certbot/bin/pip install -q --upgrade 'certbot>=5.4,<6'

if command -v ufw >/dev/null 2>&1; then
  sudo ufw allow 80/tcp >/dev/null || true
  sudo ufw allow 8089/tcp >/dev/null || true
fi

CERT_DIR=/etc/letsencrypt/live/alloclient-webrtc
if [ ! -r "$CERT_DIR/fullchain.pem" ] || [ ! -r "$CERT_DIR/privkey.pem" ]; then
  if sudo ss -ltn '( sport = :80 )' | tail -n +2 | grep -q .; then
    fail "Le port 80 est occupé : certificat IP standalone impossible."
  fi
  sudo /opt/alloclient-certbot/bin/certbot certonly --standalone --non-interactive --agree-tos --register-unsafely-without-email --preferred-profile shortlived --ip-address "$PUBLIC_IP" --cert-name alloclient-webrtc
fi
sudo test -r "$CERT_DIR/fullchain.pem" || fail "Certificat WebRTC absent"
sudo test -r "$CERT_DIR/privkey.pem" || fail "Clé WebRTC absente"

mkdir -p "$BACKUP" "$STAGE"
sudo cp -a "$APP_DIR/asterisk" "$BACKUP/asterisk"
sudo cp "$APP_DIR/docker-compose.yml" "$BACKUP/docker-compose.yml"
sudo cp "$APP_DIR/.env" "$BACKUP/.env"
tar -xzf "$ARCHIVE" -C "$STAGE"
test -f "$STAGE/asterisk/pjsip.conf" || fail "archive WebRTC invalide"
test -f "$STAGE/docker-compose.yml" || fail "docker-compose absent"

sudo rm -rf "$APP_DIR/asterisk"
sudo cp -a "$STAGE/asterisk" "$APP_DIR/asterisk"
sudo cp "$STAGE/docker-compose.yml" "$APP_DIR/docker-compose.yml"
$COMPOSE config --quiet
$COMPOSE build asterisk
$COMPOSE up -d --no-deps --force-recreate asterisk

AST_STATE=""
for _ in $(seq 1 30); do
  AST_STATE="$(sudo docker inspect -f '{{.State.Health.Status}}' "$AST" 2>/dev/null || true)"
  [ "$AST_STATE" != "healthy" ] || break
  sleep 2
done
[ "$AST_STATE" = "healthy" ] || fail "Asterisk non healthy après activation WebRTC"

C="sudo docker exec $AST"
$C asterisk -rx 'module show like res_http_websocket' | grep -q res_http_websocket || fail "res_http_websocket absent"

if ! $C asterisk -rx 'module show like res_pjsip_transport_websocket' | grep -q res_pjsip_transport_websocket; then
  MODULE_PATH="$($C sh -lc "find /usr/lib -type f -name res_pjsip_transport_websocket.so -print -quit")"
  [ -n "$MODULE_PATH" ] || fail "fichier res_pjsip_transport_websocket.so absent de l'image"
  LOAD_RESULT="$($C asterisk -rx 'module load res_pjsip_transport_websocket.so' 2>&1 || true)"
  echo "$LOAD_RESULT"
  $C asterisk -rx 'module show like res_pjsip_transport_websocket' | grep -q res_pjsip_transport_websocket || {
    sudo docker logs --tail=80 "$AST" 2>&1 || true
    fail "res_pjsip_transport_websocket présent mais impossible à charger"
  }
  $C asterisk -rx 'pjsip reload' >/dev/null 2>&1 || true
fi
HTTP_STATUS="$($C asterisk -rx 'http show status')"
grep -q 8089 <<<"$HTTP_STATUS" || { echo "$HTTP_STATUS"; fail "HTTPS 8089 absent"; }
grep -q '/ws' <<<"$HTTP_STATUS" || { echo "$HTTP_STATUS"; fail "WebSocket /ws absent"; }
$C asterisk -rx 'pjsip reload' >/dev/null 2>&1 || true
if ! $C asterisk -rx 'pjsip show endpoint operator' | grep -qi operator; then
  echo "=== PJSIP ENDPOINTS ==="
  $C asterisk -rx 'pjsip show endpoints' || true
  echo "=== PJSIP TRANSPORTS ==="
  $C asterisk -rx 'pjsip show transports' || true
  echo "=== ASTERISK LOGS ==="
  sudo docker logs --tail=120 "$AST" 2>&1 || true
  fail "endpoint operator absent"
fi

REG_OK=0
REG=""
for _ in $(seq 1 30); do
  REG="$($C asterisk -rx 'pjsip show registrations' 2>/dev/null || true)"
  if grep -qi ovh-registration <<<"$REG" && grep -Eqi '\bRegistered\b' <<<"$REG" && ! grep -Eqi 'Not Registered|Rejected|Failed' <<<"$REG"; then
    REG_OK=1
    break
  fi
  sleep 2
done
[ "$REG_OK" = "1" ] || { echo "$REG"; fail "trunk OVH non enregistré"; }

VERIFY="$(echo | sudo openssl s_client -connect "$PUBLIC_IP:8089" -verify_ip "$PUBLIC_IP" -CAfile "$CERT_DIR/fullchain.pem" 2>&1 || true)"
grep -q 'Verify return code: 0 (ok)' <<<"$VERIFY" || { echo "$VERIFY" | tail -n 20; fail "certificat WSS invalide"; }

WSS_URL="wss://$PUBLIC_IP:8089/ws"
if sudo grep -q '^WEBRTC_WSS_URL=' "$APP_DIR/.env"; then
  sudo sed -i "s|^WEBRTC_WSS_URL=.*|WEBRTC_WSS_URL=$WSS_URL|" "$APP_DIR/.env"
else
  printf '\nWEBRTC_WSS_URL=%s\n' "$WSS_URL" | sudo tee -a "$APP_DIR/.env" >/dev/null
fi

$COMPOSE up -d --no-deps --force-recreate gateway
sleep 8
GW_HEALTH="$(curl -fsS "http://127.0.0.1:$HEALTH_PORT/health")" || fail "gateway injoignable"
grep -q '"webrtc_ready":true' <<<"$GW_HEALTH" || fail "webrtc_ready n'est pas vrai"
grep -Fq ""webrtc_wss_url":"$WSS_URL"" <<<"$GW_HEALTH" || fail "URL WSS incorrecte"

sudo tee /usr/local/sbin/alloclient-renew-webrtc >/dev/null <<'RENEW'
#!/usr/bin/env bash
set -euo pipefail
CERT=/etc/letsencrypt/live/alloclient-webrtc/fullchain.pem
STAMP=/var/lib/alloclient-webrtc-cert.mtime
CERTBOT=/opt/alloclient-certbot/bin/certbot
GW=voice-gateway-gateway-1
AST=voice-gateway-asterisk-1
APP_DIR=/root/voice-gateway
PORT="$(awk -F= '/^HEALTH_PORT=/{print $2}' "$APP_DIR/.env" | tail -1)"
[ -n "$PORT" ] || PORT=3000
"$CERTBOT" renew --cert-name alloclient-webrtc --quiet || exit 1
NEW="$(stat -c %Y "$CERT" 2>/dev/null || echo 0)"
OLD="$(cat "$STAMP" 2>/dev/null || echo 0)"
[ "$NEW" -gt "$OLD" ] || exit 0
ACTIVE="$(curl -fsS "http://127.0.0.1:$PORT/health" 2>/dev/null | python3 -c 'import json,sys; print(int(json.load(sys.stdin).get("active_calls",0)))' 2>/dev/null || echo 1)"
[ "$ACTIVE" = "0" ] || exit 0
docker restart "$AST" >/dev/null
sleep 6
docker restart "$GW" >/dev/null
printf '%s\n' "$NEW" > "$STAMP"
RENEW
sudo chmod 700 /usr/local/sbin/alloclient-renew-webrtc
sudo stat -c %Y "$CERT_DIR/fullchain.pem" | sudo tee /var/lib/alloclient-webrtc-cert.mtime >/dev/null
echo '17 4 * * * root /usr/local/sbin/alloclient-renew-webrtc >>/var/log/alloclient-webrtc-renew.log 2>&1' | sudo tee /etc/cron.d/alloclient-webrtc-renew >/dev/null
sudo chmod 644 /etc/cron.d/alloclient-webrtc-renew

SUCCESS=1
cleanup
trap - EXIT
echo "WEBRTC_READY $WSS_URL"
echo "$GW_HEALTH"
