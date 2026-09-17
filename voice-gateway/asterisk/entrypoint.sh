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
VARS='${OVH_SIP_USERNAME} ${OVH_SIP_PASSWORD} ${OVH_SIP_SERVER} ${PUBLIC_IP} ${ARI_PASSWORD} ${AMI_PASSWORD}'
for f in pjsip.conf ari.conf manager.conf; do
  envsubst "$VARS" < "/etc/asterisk-templates/$f" > "/etc/asterisk/$f"
done
for f in extensions.conf http.conf rtp.conf musiconhold.conf logger.conf; do
  cp "/etc/asterisk-templates/$f" "/etc/asterisk/$f"
done

mkdir -p /var/lib/asterisk/sounds/alloclient
exec asterisk -f
