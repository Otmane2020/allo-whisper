FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends asterisk gettext-base curl \
 && rm -rf /var/lib/apt/lists/*

# Les configurations contenant des secrets sont des gabarits : entrypoint.sh
# y injecte les variables d'environnement au démarrage (jamais dans Git).
COPY *.conf /etc/asterisk-templates/
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh && mkdir -p /var/lib/asterisk/sounds/alloclient

ENTRYPOINT ["/entrypoint.sh"]
