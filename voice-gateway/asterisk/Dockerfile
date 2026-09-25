FROM ubuntu:24.04

RUN apt-get update \
 && apt-get install -y --no-install-recommends asterisk gettext-base curl openssl \
 && rm -rf /var/lib/apt/lists/*

# Les configurations contenant des secrets sont des gabarits : entrypoint.sh
# y injecte les variables d'environnement au démarrage (jamais dans Git).
COPY *.conf /etc/asterisk-templates/
COPY entrypoint.sh /entrypoint.sh
# Les paquets peuvent etre prepares depuis Windows. Normaliser les fins de
# ligne garantit que le shebang reste executable sous Linux.
RUN sed -i 's/\r$//' /entrypoint.sh \
 && chmod +x /entrypoint.sh \
 && mkdir -p /var/lib/asterisk/sounds/alloclient

ENTRYPOINT ["/entrypoint.sh"]
