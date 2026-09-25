#!/bin/bash
set -euo pipefail

: "${OVH_SIP_USERNAME:?variable manquante}"
: "${OVH_SIP_PASSWORD:?variable manquante}"
: "${OVH_SIP_SERVER:?variable manquante}"
: "${PUBLIC_IP:?variable manquante}"
: "${ARI_PASSWORD:?variable manquante}"
: "${AMI_PASSWORD:?variable manquante}"

# Seuls les fichiers contenant des secrets ou des réglages réseau sont
# templatés ; le dialplan et les autres fichiers sont copiés tels quels
# (ils contiennent des variables ${...} propres à Asterisk).
export OVH_SIP_PORT="${OVH_SIP_PORT:-5060}" RTP_START="${RTP_START:-10000}" RTP_END="${RTP_END:-20000}"
export OVH_PHONE_NUMBER="${OVH_PHONE_NUMBER:-$OVH_SIP_USERNAME}"
VARS='${OVH_SIP_USERNAME} ${OVH_SIP_PASSWORD} ${OVH_SIP_SERVER} ${OVH_SIP_PORT} ${PUBLIC_IP} ${ARI_PASSWORD} ${AMI_PASSWORD} ${RTP_START} ${RTP_END}'
for f in pjsip.conf ari.conf manager.conf rtp.conf; do
  envsubst "$VARS" < "/etc/asterisk-templates/$f" > "/etc/asterisk/$f"
done
for f in extensions.conf http.conf musiconhold.conf logger.conf; do
  cp "/etc/asterisk-templates/$f" "/etc/asterisk/$f"
done

mkdir -p /var/lib/asterisk/sounds/alloclient/hold /var/lib/asterisk/sounds/alloclient/greeting
exec asterisk -f
