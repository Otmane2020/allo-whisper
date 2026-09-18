#!/usr/bin/env bash
# Installation de la passerelle vocale AlloClient sur un VPS Debian/Ubuntu
# disposant d'une adresse IP publique fixe.
# Aucun secret n'est affiché, journalisé ou envoyé ailleurs.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Lancez ce script en root (sudo ./install.sh)." >&2
  exit 1
fi
apt-get update
apt-get install -y curl ufw openssl fail2ban

echo "==> Installation de Docker et des outils"
if ! command -v docker >/dev/null 2>&1; then
  apt-get update
  apt-get install -y docker.io docker-compose-v2 curl ufw openssl
fi

cd "$(dirname "$0")"

if [ ! -f .env ]; then
  cp .env.example .env
  chmod 600 .env
  echo "==> Fichier .env créé. Renseignez OVH_SIP_USERNAME, OVH_SIP_PASSWORD,"
  echo "    DEEPGRAM_API_KEY, ALLOCLIENT_API_URL et VOICE_GATEWAY_SECRET,"
  echo "    puis relancez ce script."
  exit 1
fi

# Secrets techniques internes (ARI/AMI Asterisk), générés localement et
# ajoutés au .env sans jamais être affichés. PUBLIC_IP est détectée
# automatiquement (requis par Asterisk pour le SIP/RTP derrière le pare-feu).
chmod 600 .env
grep -q '^ARI_PASSWORD=.' .env || echo "ARI_PASSWORD=$(openssl rand -hex 24)" >> .env
grep -q '^AMI_PASSWORD=.' .env || echo "AMI_PASSWORD=$(openssl rand -hex 24)" >> .env
grep -q '^PUBLIC_IP=.' .env || echo "PUBLIC_IP=$(curl --max-time 10 -4 -fsS https://ifconfig.me)" >> .env

for v in OVH_SIP_USERNAME OVH_SIP_PASSWORD OVH_SIP_SERVER DEEPGRAM_API_KEY ALLOCLIENT_API_URL VOICE_GATEWAY_SECRET; do
  if ! grep -q "^$v=." .env; then
    echo "ERREUR : $v n'est pas renseigné dans .env" >&2
    exit 1
  fi
done

gateway_rtp_start=$(sed -n 's/^RTP_START=//p' .env | tail -1)
gateway_rtp_end=$(sed -n 's/^RTP_END=//p' .env | tail -1)
gateway_sip_port=$(sed -n 's/^OVH_SIP_PORT=//p' .env | tail -1)
gateway_rtp_start=${gateway_rtp_start:-10000}
gateway_rtp_end=${gateway_rtp_end:-20000}
gateway_sip_port=${gateway_sip_port:-5060}
for gateway_port in "$gateway_rtp_start" "$gateway_rtp_end" "$gateway_sip_port"; do
 [[ "$gateway_port" =~ ^[0-9]+$ ]] && (( gateway_port >= 1024 && gateway_port <= 65535 )) || { echo 'Port invalide'; exit 1; }
done

if grep -q '^VOICE_ENGINE=openrouter$' .env; then
  for v in OPENROUTER_API_KEY OPENROUTER_PRIMARY_MODEL OPENROUTER_FALLBACK_MODEL; do
    grep -q "^$v=." .env || { echo "ERREUR : $v doit être renseigné dans .env" >&2; exit 1; }
  done
fi
(( gateway_rtp_start < gateway_rtp_end )) || { echo 'Plage RTP invalide'; exit 1; }
echo "==> Pare-feu et protection SSH"
ufw allow 22/tcp
ufw allow "$gateway_sip_port/udp"
ufw allow "$gateway_rtp_start:$gateway_rtp_end/udp"
ufw --force enable
if [ ! -f /etc/fail2ban/jail.d/alloclient-sshd.local ]; then
  printf '[sshd]\nenabled = true\nbackend = systemd\n' > /etc/fail2ban/jail.d/alloclient-sshd.local
fi
systemctl enable --now fail2ban
# Ne pas ouvrir le port HTTP publiquement : proxy HTTPS ou accès privé pour les rappels.

echo "==> Construction et démarrage des services"
docker compose up -d --build

echo "==> Vérification de l'état (patientez 30 s)"
sleep 30
if curl --max-time 10 -fsS http://127.0.0.1:3000/health; then
  echo
  echo "La passerelle répond. Suivi des journaux : docker compose logs -f"
else
  echo "La passerelle ne répond pas encore : consultez 'docker compose logs -f'"
fi
