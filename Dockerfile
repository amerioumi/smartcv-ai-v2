# Image de production (non testée localement : Docker n'est pas installé sur la machine de développement ; voir docs/PRODUCTION.md).
FROM node:26-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev

FROM node:26-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
# Chromium pour les exports PDF, avec ses dépendances système.
RUN node -e "" && npx --yes playwright-core@1.66.0 install --with-deps chromium && rm -rf /var/lib/apt/lists/*
RUN groupadd -r smartcv && useradd -r -g smartcv -m smartcv
COPY --from=build --chown=smartcv:smartcv /app/package.json /app/next.config.ts ./
COPY --from=build --chown=smartcv:smartcv /app/node_modules ./node_modules
COPY --from=build --chown=smartcv:smartcv /app/.next ./.next
COPY --from=build --chown=smartcv:smartcv /app/public ./public
COPY --from=build --chown=smartcv:smartcv /app/drizzle ./drizzle
COPY --from=build --chown=smartcv:smartcv /app/scripts/migrate-prod.mjs /app/scripts/backup.mjs ./scripts/
USER smartcv
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000", "-H", "0.0.0.0"]
