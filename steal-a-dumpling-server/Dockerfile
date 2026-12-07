# The Steal a Dumpling game server (Colyseus), as Boxity hosting (Legion) runs it.
# Boxity injects PORT, MONGODB_URI (the shared save database) and the BLOXITY_* variables.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# dependencies first, so they are cached between builds
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
ENV PORT=2567
EXPOSE 2567

# SIGTERM (a redeploy or scale-down) is handled in src/index.js: every player's save is written first
CMD ["node", "src/index.js"]
