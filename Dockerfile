# Build stage for shared dependencies
FROM node:20-alpine AS base
WORKDIR /app

# Install wget and pnpm
RUN apk add --no-cache wget && \
    wget -qO /bin/pnpm "https://github.com/pnpm/pnpm/releases/latest/download/pnpm-linuxstatic-x64" && \
    chmod +x /bin/pnpm && \
    pnpm config set store-dir /pnpm/store

COPY . .

# Build stage for the newsletter app
FROM base AS newsletter-builder
WORKDIR /app/newsletter

# Create necessary directories in one layer
RUN mkdir -p \
    .next/{cache,static,standalone} \
    public \
    src/{pages,components,lib,emails,types}

# Install dependencies with caching
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --no-frozen-lockfile && \
    pnpm install

ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_SKIP_TYPE_CHECK=1 \
    NEXT_SKIP_LINT=1

RUN pnpm build && \
    ls -la .next/standalone && \
    ls -la .next/static

# Build stage for the cinesolve-watch app
FROM base AS watch-builder
WORKDIR /app/cinesolve-watch

# Create necessary directories in one layer
RUN mkdir -p \
    .next/{cache,static,standalone} \
    public \
    app \
    prisma/{migrations,database} \
    src/{components,lib,types} && \
    touch prisma/migrations/.gitkeep

# Install dependencies with caching
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --no-frozen-lockfile && \
    pnpm install

RUN pnpm prisma generate

ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_SKIP_TYPE_CHECK=1 \
    NEXT_SKIP_LINT=1

RUN pnpm build && \
    ls -la .next/standalone && \
    ls -la .next/static

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

# Install system dependencies in one layer
RUN apk add --no-cache wget sqlite openssl && \
    wget -qO /bin/pnpm "https://github.com/pnpm/pnpm/releases/latest/download/pnpm-linuxstatic-x64" && \
    chmod +x /bin/pnpm && \
    pnpm config set store-dir /pnpm/store && \
    npm install -g pm2 prisma

# Create all necessary directories in one layer
RUN mkdir -p \
    newsletter/.next/{static,server} \
    newsletter/public \
    newsletter/cache \
    cinesolve-watch/.next/{static,server} \
    cinesolve-watch/public \
    cinesolve-watch/cache \
    cinesolve-watch/prisma/{migrations,database} \
    logs

# Copy newsletter files
COPY --from=newsletter-builder /app/newsletter/.next/standalone/. ./newsletter/
COPY --from=newsletter-builder /app/newsletter/.next/static ./newsletter/.next/static
COPY --from=newsletter-builder /app/newsletter/public/. ./newsletter/public/
COPY --from=newsletter-builder /app/newsletter/package.json ./newsletter/

# Copy cinesolve-watch files
COPY --from=watch-builder /app/cinesolve-watch/.next/standalone/. ./cinesolve-watch/
COPY --from=watch-builder /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/static
COPY --from=watch-builder /app/cinesolve-watch/public/. ./cinesolve-watch/public/
COPY --from=watch-builder /app/cinesolve-watch/package.json ./cinesolve-watch/

# Copy Prisma files
COPY --from=watch-builder /app/cinesolve-watch/prisma/schema.prisma ./cinesolve-watch/prisma/
COPY --from=watch-builder /app/cinesolve-watch/prisma/migrations/. ./cinesolve-watch/prisma/migrations/
COPY --from=watch-builder /app/cinesolve-watch/node_modules/.pnpm/@prisma+client@*/node_modules/@prisma/client/. ./cinesolve-watch/node_modules/@prisma/client/
COPY --from=watch-builder /app/cinesolve-watch/node_modules/.pnpm/@prisma+engines@*/node_modules/@prisma/engines/. ./cinesolve-watch/node_modules/@prisma/engines/

# Copy configuration files
COPY ecosystem.config.js ./
COPY --chmod=755 startup.sh ./

EXPOSE 2355 2356

CMD ["./startup.sh"]