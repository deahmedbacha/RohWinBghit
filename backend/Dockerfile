# Use Debian-slim (glibc), NOT alpine (musl): native modules like sharp and
# @sentry/profiling-node ship glibc prebuilt binaries and crash on musl.
FROM node:20-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

# Production stage
FROM node:20-slim

WORKDIR /app

# Set Node environment strictly to production
ENV NODE_ENV=production

COPY package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY src ./src

# Migration tooling so `knex migrate:latest` can run on deploy.
# Seeds stay out: they wipe tables and create accounts with known passwords.
COPY knexfile.js ./
COPY migrations ./migrations

# The app itself is read-only for the runtime user; only these are writable.
# A volume mounted on /app/uploads must belong to uid 1000 (node) as well.
RUN mkdir -p uploads logs && chown node:node uploads logs

USER node

# Expose HTTP port
EXPOSE 8080

# Run the app
CMD ["node", "src/server.js"]
