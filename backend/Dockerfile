# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (including devDependencies for build steps if any exist)
RUN npm ci

# Copy source code
COPY . .

# Production stage
FROM node:18-alpine

WORKDIR /app

# Set Node environment strictly to production
ENV NODE_ENV=production

# Copy built node_modules (production only)
COPY package*.json ./
RUN npm ci --only=production

# Copy source from builder
COPY --from=builder /app/src ./src
COPY --from=builder /app/uploads ./uploads

# Expose HTTP port
EXPOSE 8080

# Run the app
CMD ["node", "src/server.js"]
