FROM node:22-bookworm-slim

# ffmpeg : conversion de la musique d'attente en WAV mono 8 kHz (format téléphonie).
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg curl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
RUN mkdir -p /sounds

ENV NODE_ENV=production
CMD ["node", "src/index.js"]
