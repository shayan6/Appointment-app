# Images for the demo server (deploy/docker-compose.yml). Built on the server from this repo.

# ── Everything installed, once ─────────────────────────────────────────
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/booking/package.json apps/booking/
COPY apps/dashboard/package.json apps/dashboard/
COPY packages/shared/package.json packages/shared/
RUN npm ci
COPY . .

# ── API: also runs migrations at start, and the nightly demo reset ────
FROM deps AS api
RUN npm run build -w @appt/api
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
EXPOSE 4000
CMD ["sh", "-c", "npm run db:migrate && exec node apps/api/dist/index.js"]

# ── The two frontends, with the server's addresses built in ───────────
FROM deps AS web-build
ARG VITE_API_URL
ARG VITE_BOOKING_URL
ENV VITE_API_URL=$VITE_API_URL VITE_BOOKING_URL=$VITE_BOOKING_URL
RUN npm run build -w @appt/booking -w @appt/dashboard

# ── Caddy: HTTPS certificates, the frontends, and the API behind it ───
FROM caddy:2 AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/apps/booking/dist /srv/booking
COPY --from=web-build /app/apps/dashboard/dist /srv/dashboard
