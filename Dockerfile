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
# First update lockfile, then install with frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --no-frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_SKIP_TYPE_CHECK=1
ENV NEXT_SKIP_LINT=1
RUN mkdir -p public
RUN pnpm build

# Build stage for the cinesolve-watch app
FROM base AS watch-builder
WORKDIR /app/cinesolve-watch
# First update lockfile, then install with frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --no-frozen-lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
# Create Prisma directories and generate client
RUN mkdir -p prisma/migrations public
RUN touch prisma/migrations/.gitkeep
RUN pnpm prisma generate
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_SKIP_TYPE_CHECK=1
ENV NEXT_SKIP_LINT=1
RUN pnpm build

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

# Install wget and pnpm
RUN apk add --no-cache wget
RUN wget -qO /bin/pnpm "https://github.com/pnpm/pnpm/releases/latest/download/pnpm-linuxstatic-x64" && chmod +x /bin/pnpm
RUN pnpm config set store-dir /pnpm/store

# Install PM2 globally
RUN npm install -g pm2

# Create necessary directories
RUN mkdir -p \
    newsletter/.next/static \
    cinesolve-watch/.next/static \
    newsletter/public \
    cinesolve-watch/public \
    cinesolve-watch/prisma/migrations

# Copy standalone builds and required files for newsletter
COPY --from=newsletter-builder /app/newsletter/.next/standalone/newsletter ./newsletter
COPY --from=newsletter-builder /app/newsletter/.next/static ./newsletter/.next/static/
COPY --from=newsletter-builder /app/newsletter/public/ ./newsletter/public/

# Copy standalone builds and required files for cinesolve-watch
COPY --from=watch-builder /app/cinesolve-watch/.next/standalone/cinesolve-watch ./cinesolve-watch
COPY --from=watch-builder /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/static/
COPY --from=watch-builder /app/cinesolve-watch/public/ ./cinesolve-watch/public/

# Copy Prisma files
COPY --from=watch-builder /app/cinesolve-watch/prisma/schema.prisma ./cinesolve-watch/prisma/
COPY --from=watch-builder /app/cinesolve-watch/prisma/migrations/ ./cinesolve-watch/prisma/migrations/

# Copy server files
COPY --from=newsletter-builder /app/newsletter/.next/standalone/server.js ./newsletter/
COPY --from=watch-builder /app/cinesolve-watch/.next/standalone/server.js ./cinesolve-watch/

# Copy PM2 configuration
COPY ecosystem.config.js ./

EXPOSE 2355 2356

CMD ["pm2-runtime", "start", "ecosystem.config.js"] 