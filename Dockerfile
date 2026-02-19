# Base image with shared tooling
FROM node:24-trixie-slim AS base
WORKDIR /app

RUN apt-get update && \
    apt-get install -y --no-install-recommends python3 make g++ ca-certificates && \
    rm -rf /var/lib/apt/lists/*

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

# Install cinesolve-watch production deps for runtime (needed for Prisma CLI in distroless).
FROM node:24-trixie-slim AS watch-prod-deps
WORKDIR /app/cinesolve-watch
COPY cinesolve-watch/package*.json ./
RUN npm ci --omit=dev

# Production image
FROM gcr.io/distroless/nodejs24-debian13:nonroot AS runner
WORKDIR /app

# Copy built newsletter assets
COPY --from=newsletter-builder --chown=65532:65532 /app/newsletter/.next/standalone ./newsletter/.next/standalone
COPY --from=newsletter-builder --chown=65532:65532 /app/newsletter/.next/static ./newsletter/.next/static
COPY --from=newsletter-builder --chown=65532:65532 /app/newsletter/.next/static ./newsletter/.next/standalone/.next/static
COPY --from=newsletter-builder --chown=65532:65532 /app/newsletter/.next/static ./newsletter/.next/standalone/newsletter/.next/static
COPY --from=newsletter-builder --chown=65532:65532 /app/newsletter/public ./newsletter/public
COPY --from=newsletter-builder --chown=65532:65532 /app/newsletter/package.json ./newsletter/

# Copy built cinesolve-watch assets
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/.next/standalone ./cinesolve-watch/.next/standalone
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/static
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/standalone/.next/static
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/standalone/cinesolve-watch/.next/static
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/public ./cinesolve-watch/public
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/package.json ./cinesolve-watch/
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/prisma ./cinesolve-watch/prisma
COPY --from=watch-builder --chown=65532:65532 /app/cinesolve-watch/prisma.config.ts ./cinesolve-watch/prisma.config.ts

# Copy production dependencies (required for Prisma CLI + runtime).
COPY --from=watch-prod-deps --chown=65532:65532 /app/cinesolve-watch/node_modules ./cinesolve-watch/node_modules

COPY --chown=65532:65532 entrypoint.mjs ./entrypoint.mjs

EXPOSE 2355 2356

CMD ["/app/entrypoint.mjs"]
