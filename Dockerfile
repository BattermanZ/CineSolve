# Base image with shared tooling
FROM node:24-alpine AS base
WORKDIR /app

RUN apk add --no-cache python3 make g++

# Install root dependencies (for scripts like concurrently)
COPY package*.json ./
RUN npm ci

# Build newsletter app
FROM base AS newsletter-builder
WORKDIR /app/newsletter

COPY newsletter/package*.json ./
RUN npm ci
COPY newsletter/ .

ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# Build cinesolve-watch app
FROM base AS watch-builder
WORKDIR /app/cinesolve-watch

COPY cinesolve-watch/package*.json ./
RUN npm ci
COPY cinesolve-watch/ .

RUN npx prisma generate

ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# Production image
FROM node:24-alpine AS runner
WORKDIR /app

RUN apk add --no-cache sqlite openssl && \
    npm install -g pm2 prisma@6.12.0

# Copy built newsletter assets
COPY --from=newsletter-builder /app/newsletter/.next/standalone ./newsletter/.next/standalone
COPY --from=newsletter-builder /app/newsletter/.next/static ./newsletter/.next/static
COPY --from=newsletter-builder /app/newsletter/.next/static ./newsletter/.next/standalone/.next/static
COPY --from=newsletter-builder /app/newsletter/.next/static ./newsletter/.next/standalone/newsletter/.next/static
COPY --from=newsletter-builder /app/newsletter/public ./newsletter/public
COPY --from=newsletter-builder /app/newsletter/package.json ./newsletter/

# Copy built cinesolve-watch assets
COPY --from=watch-builder /app/cinesolve-watch/.next/standalone ./cinesolve-watch/.next/standalone
COPY --from=watch-builder /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/static
COPY --from=watch-builder /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/standalone/.next/static
COPY --from=watch-builder /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/standalone/cinesolve-watch/.next/static
COPY --from=watch-builder /app/cinesolve-watch/public ./cinesolve-watch/public
COPY --from=watch-builder /app/cinesolve-watch/package.json ./cinesolve-watch/
COPY --from=watch-builder /app/cinesolve-watch/prisma ./cinesolve-watch/prisma

# Runtime configuration
COPY ecosystem.config.js ./
COPY --chmod=755 startup.sh ./

EXPOSE 2355 2356

CMD ["./startup.sh"]
