#!/bin/bash
set -euo pipefail

: "${OVH_SIP_USERNAME:?variable manquante}"
: "${OVH_SIP_PASSWORD:?variable manquante}"
: "${OVH_SIP_SERVER:?variable manquante}"
: "${PUBLIC_IP:?variable manquante}"
: "${ARI_PASSWORD:?variable manquante}"
: "${AMI_PASSWORD:?variable manquante}"
: "${VOICE_GATEWAY_SECRET:?variable manquante}"

# Seuls les fichiers contenant des secrets ou des réglages réseau sont
# templatés ; le dialplan et les autres fichiers sont copiés tels quels
# (ils contiennent des variables ${...} propres à Asterisk).
export OVH_SIP_PORT="${OVH_SIP_PORT:-5060}" RTP_START="${RTP_START:-10000}" RTP_END="${RTP_END:-20000}"
export OVH_PHONE_NUMBER="${OVH_PHONE_NUMBER:-$OVH_SIP_USERNAME}"
export WEBRTC_OPERATOR_PASSWORD="${WEBRTC_OPERATOR_PASSWORD:-$(printf '%s' "${VOICE_GATEWAY_SECRET}:operator-sip:v2:benyahya.otmane@gmail.com" | sha256sum | cut -c1-32)}"
VARS='${OVH_SIP_USERNAME} ${OVH_SIP_PASSWORD} ${OVH_SIP_SERVER} ${OVH_SIP_PORT} ${PUBLIC_IP} ${ARI_PASSWORD} ${AMI_PASSWORD} ${RTP_START} ${RTP_END} ${WEBRTC_OPERATOR_PASSWORD}'
for f in pjsip.conf ari.conf manager.conf rtp.conf; do
  envsubst "$VARS" < "/etc/asterisk-templates/$f" > "/etc/asterisk/$f"
done
for f in extensions.conf http.conf musiconhold.conf logger.conf modules.conf; do
  cp "/etc/asterisk-templates/$f" "/etc/asterisk/$f"
done

mkdir -p /etc/asterisk/keys
CERT_DIR="/etc/letsencrypt/live/alloclient-webrtc"
if [[ -r "$CERT_DIR/fullchain.pem" && -r "$CERT_DIR/privkey.pem" ]]; then
  cp -L "$CERT_DIR/fullchain.pem" /etc/asterisk/keys/alloclient-webrtc-fullchain.pem
  cp -L "$CERT_DIR/privkey.pem" /etc/asterisk/keys/alloclient-webrtc-privkey.pem
else
  echo "WARN: certificat public WebRTC absent, génération d'un certificat local de secours" >&2
  openssl req -x509 -nodes -newkey rsa:2048 -days 2 \
    -subj "/CN=${PUBLIC_IP}" \
    -keyout /etc/asterisk/keys/alloclient-webrtc-privkey.pem \
    -out /etc/asterisk/keys/alloclient-webrtc-fullchain.pem >/dev/null 2>&1
fi
chmod 644 /etc/asterisk/keys/alloclient-webrtc-fullchain.pem
chmod 600 /etc/asterisk/keys/alloclient-webrtc-privkey.pem

mkdir -p /var/lib/asterisk/sounds/alloclient/hold /var/lib/asterisk/sounds/alloclient/greeting
exec asterisk -f
