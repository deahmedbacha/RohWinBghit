# Build stage
# Use Debian-slim (glibc), NOT alpine (musl): native modules like sharp and
# @sentry/profiling-node ship glibc prebuilt binaries and crash on musl.
FROM node:18-slim AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (including devDependencies for build steps if any exist)
RUN npm ci

# Copy source code
COPY . .

# Ensure uploads directory exists in the builder stage
RUN mkdir -p /app/uploads

# Production stage
FROM node:18-slim

WORKDIR /app

# Set Node environment strictly to production
ENV NODE_ENV=production

# Copy built node_modules (production only)
COPY package*.json ./
RUN npm ci --only=production

# Copy source from builder
COPY --from=builder /app/src ./src

# Copy migration tooling so `knex migrate:latest` can run on deploy
COPY --from=builder /app/knexfile.js ./knexfile.js
COPY --from=builder /app/migrations ./migrations
COPY --from=builder /app/seeds ./seeds

# Copy uploads dir (may be empty, but must exist for the server to start)
RUN mkdir -p /app/uploads
COPY --from=builder /app/uploads ./uploads

# Expose HTTP port
EXPOSE 8080

# Run the app
CMD ["node", "src/server.js"]
