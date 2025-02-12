# Build stage for shared dependencies
FROM node:20-alpine AS base
WORKDIR /app

# Install wget and pnpm
RUN apk add --no-cache wget
RUN wget -qO /bin/pnpm "https://github.com/pnpm/pnpm/releases/latest/download/pnpm-linuxstatic-x64" && chmod +x /bin/pnpm
RUN pnpm config set store-dir /pnpm/store

COPY . .

# Build stage for the newsletter app
FROM base AS newsletter-builder
WORKDIR /app/newsletter
# Create all necessary directories
RUN mkdir -p \
    .next/cache \
    .next/static \
    .next/standalone \
    public \
    src/pages \
    src/components \
    src/lib \
    src/emails \
    src/types

# Two-step installation: first update lockfile, then install with frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --no-frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_SKIP_TYPE_CHECK=1
ENV NEXT_SKIP_LINT=1
RUN pnpm build

# Build stage for the cinesolve-watch app
FROM base AS watch-builder
WORKDIR /app/cinesolve-watch
# Create all necessary directories
RUN mkdir -p \
    .next/cache \
    .next/static \
    .next/standalone \
    public \
    app \
    prisma/migrations \
    prisma/database \
    src/components \
    src/lib \
    src/types

# Two-step installation: first update lockfile, then install with frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --no-frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install
RUN touch prisma/migrations/.gitkeep
RUN pnpm prisma generate
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_SKIP_TYPE_CHECK=1
ENV NEXT_SKIP_LINT=1
RUN pnpm build

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

# Install wget, pnpm, sqlite and other dependencies
RUN apk add --no-cache wget sqlite openssl

# Install pnpm and configure it
RUN wget -qO /bin/pnpm "https://github.com/pnpm/pnpm/releases/latest/download/pnpm-linuxstatic-x64" && chmod +x /bin/pnpm
RUN pnpm config set store-dir /pnpm/store

# Install PM2 and Prisma CLI globally
RUN npm install -g pm2 prisma

# Create all necessary directories for both apps
RUN mkdir -p \
    newsletter/.next/static \
    newsletter/.next/server \
    newsletter/public \
    newsletter/cache \
    cinesolve-watch/.next/static \
    cinesolve-watch/.next/server \
    cinesolve-watch/public \
    cinesolve-watch/cache \
    cinesolve-watch/prisma/migrations \
    cinesolve-watch/prisma/database

# Copy standalone builds and required files for newsletter
COPY --from=newsletter-builder /app/newsletter/.next/standalone/ ./newsletter/
COPY --from=newsletter-builder /app/newsletter/.next/static/ ./newsletter/.next/static/
COPY --from=newsletter-builder /app/newsletter/public/ ./newsletter/public/

# Copy standalone builds and required files for cinesolve-watch
COPY --from=watch-builder /app/cinesolve-watch/.next/standalone/ ./cinesolve-watch/
COPY --from=watch-builder /app/cinesolve-watch/.next/static/ ./cinesolve-watch/.next/static/
COPY --from=watch-builder /app/cinesolve-watch/public/ ./cinesolve-watch/public/

# Copy Prisma files
COPY --from=watch-builder /app/cinesolve-watch/prisma/schema.prisma ./cinesolve-watch/prisma/
COPY --from=watch-builder /app/cinesolve-watch/prisma/migrations/ ./cinesolve-watch/prisma/migrations/
COPY --from=watch-builder /app/cinesolve-watch/node_modules/.pnpm/@prisma+client@*/node_modules/@prisma/client ./cinesolve-watch/node_modules/@prisma/client
COPY --from=watch-builder /app/cinesolve-watch/node_modules/.pnpm/@prisma+engines@*/node_modules/@prisma/engines ./cinesolve-watch/node_modules/@prisma/engines

# Copy package files for potential runtime dependencies
COPY --from=newsletter-builder /app/newsletter/package.json ./newsletter/
COPY --from=watch-builder /app/cinesolve-watch/package.json ./cinesolve-watch/

# Copy PM2 configuration and startup script
COPY ecosystem.config.js ./
COPY --chmod=755 startup.sh ./

EXPOSE 2355 2356

CMD ["./startup.sh"]