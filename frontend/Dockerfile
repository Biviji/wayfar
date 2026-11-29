# Wayfar website. Build from frontend/:
#   docker build -t wayfar-frontend frontend
# API_URL is where the server reaches the API (baked into the /api proxy at build time);
# MAPS=on shows the map (the MapTiler key itself is given at run time). What the browser needs
# is baked in at build time too: SENTRY_DSN (error reports, see src/instrumentation-client.ts),
# APP_RELEASE (the commit, to tell versions apart in the reports) and STATUS_URL (a status page
# linked from the error pages).
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG API_URL=http://backend:8000
ARG MAPS=on
ARG SENTRY_DSN=""
ARG APP_RELEASE=""
ARG STATUS_URL=""
ENV API_URL=$API_URL MAPS=$MAPS NEXT_TELEMETRY_DISABLED=1     NEXT_PUBLIC_SENTRY_DSN=$SENTRY_DSN NEXT_PUBLIC_APP_RELEASE=$APP_RELEASE     NEXT_PUBLIC_STATUS_URL=$STATUS_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
ARG API_URL=http://backend:8000
ENV API_URL=$API_URL
# the standalone server holds only the files it uses
COPY --from=build --chown=node /app/.next/standalone ./
COPY --from=build --chown=node /app/.next/static ./.next/static
COPY --from=build --chown=node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
