#!/usr/bin/env bash
# Installation de la passerelle vocale AlloClient sur un VPS Debian/Ubuntu
# disposant d'une adresse IP publique fixe.
# Aucun secret n'est affiché, journalisé ou envoyé ailleurs.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Lancez ce script en root (sudo ./install.sh)." >&2
  exit 1
fi

echo "==> Installation de Docker et des outils"
if ! command -v docker >/dev/null 2>&1; then
  apt-get update
  apt-get install -y docker.io docker-compose-v2 curl ufw openssl
fi

cd "$(dirname "$0")"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "==> Fichier .env créé. Renseignez OVH_SIP_USERNAME, OVH_SIP_PASSWORD,"
  echo "    DEEPGRAM_API_KEY, ALLOCLIENT_API_URL et VOICE_GATEWAY_SECRET,"
  echo "    puis relancez ce script."
  exit 1
fi

# Secrets techniques internes (ARI/AMI Asterisk), générés localement et
# ajoutés au .env sans jamais être affichés. PUBLIC_IP est détectée
# automatiquement (requis par Asterisk pour le SIP/RTP derrière le pare-feu).
grep -q '^ARI_PASSWORD=' .env || echo "ARI_PASSWORD=$(openssl rand -hex 24)" >> .env
grep -q '^AMI_PASSWORD=' .env || echo "AMI_PASSWORD=$(openssl rand -hex 24)" >> .env
grep -q '^PUBLIC_IP=' .env || echo "PUBLIC_IP=$(curl -4 -s https://ifconfig.me)" >> .env

for v in OVH_SIP_USERNAME OVH_SIP_PASSWORD OVH_SIP_SERVER DEEPGRAM_API_KEY ALLOCLIENT_API_URL VOICE_GATEWAY_SECRET; do
  if ! grep -q "^$v=." .env; then
    echo "ERREUR : $v n'est pas renseigné dans .env" >&2
    exit 1
  fi
done

echo "==> Pare-feu : SIP (5060/udp) et RTP (10000-10199/udp)"
ufw allow 5060/udp >/dev/null 2>&1 || true
ufw allow 10000:10199/udp >/dev/null 2>&1 || true

echo "==> Construction et démarrage des services"
docker compose up -d --build

echo "==> Vérification de l'état (patientez 30 s)"
sleep 30
if curl -s http://127.0.0.1:3000/health; then
  echo
  echo "La passerelle répond. Suivi des journaux : docker compose logs -f"
else
  echo "La passerelle ne répond pas encore : consultez 'docker compose logs -f'"
fi
