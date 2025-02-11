# Build stage for shared dependencies
FROM node:20-alpine AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
COPY . .

# Build stage for the newsletter app
FROM base AS newsletter-builder
WORKDIR /app/newsletter
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_SKIP_TYPE_CHECK=1
ENV NEXT_SKIP_LINT=1
RUN pnpm build

# Build stage for the cinesolve-watch app
FROM base AS watch-builder
WORKDIR /app/cinesolve-watch
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install
RUN pnpm prisma generate
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_SKIP_TYPE_CHECK=1
ENV NEXT_SKIP_LINT=1
RUN pnpm build

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

# Setup pnpm
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Install PM2 globally
RUN npm install -g pm2

# Copy standalone builds and required files for newsletter
COPY --from=newsletter-builder /app/newsletter/.next/standalone/ ./
COPY --from=newsletter-builder /app/newsletter/.next/static ./newsletter/.next/static

# Copy standalone builds and required files for cinesolve-watch
COPY --from=watch-builder /app/cinesolve-watch/.next/standalone/ ./
COPY --from=watch-builder /app/cinesolve-watch/.next/static ./cinesolve-watch/.next/static
COPY --from=watch-builder /app/cinesolve-watch/public ./cinesolve-watch/public

# Copy Prisma files
COPY --from=watch-builder /app/cinesolve-watch/prisma/schema.prisma ./cinesolve-watch/prisma/
COPY --from=watch-builder /app/cinesolve-watch/prisma/migrations ./cinesolve-watch/prisma/migrations

# Copy PM2 configuration
COPY ecosystem.config.js /app/

EXPOSE 2355 2356

CMD ["pm2-runtime", "start", "ecosystem.config.js"] 