FROM node:22-bookworm-slim

# ffmpeg : conversion de la musique d'attente en WAV mono 8 kHz (format téléphonie).
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg curl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# Commit Git déployé : placé après npm ci pour ne pas invalider le cache des
# dépendances, mais avant COPY src pour que chaque commit reconstruise src.
ARG BUILD_COMMIT=unknown
ENV BUILD_COMMIT=$BUILD_COMMIT
COPY src ./src
# Compétences sélectionnées par le chargeur de skills pour tous les agents vocaux.
COPY skills ./skills
RUN mkdir -p /sounds

ENV NODE_ENV=production
CMD ["node", "src/index.js"]
