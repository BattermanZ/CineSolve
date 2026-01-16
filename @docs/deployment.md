# Deployment & Runtime

## Local Development

- Root `npm run dev` runs both apps concurrently:
  - `newsletter` on port `2355`
  - `cinesolve-watch` on port `2356`

Relevant files:
- `package.json`
- `newsletter/package.json`
- `cinesolve-watch/package.json`

## Docker / Production Image

The repo includes a multi-stage `Dockerfile` that:

1. Builds `newsletter/` as a standalone Next.js server.
2. Builds `cinesolve-watch/` as a standalone Next.js server and generates Prisma client.
3. Produces a final runtime image that:
   - installs `pm2` and `prisma` globally
   - copies `.next/standalone` outputs for both apps
   - starts both apps via `pm2-runtime` using `ecosystem.config.js`

Relevant files:
- `Dockerfile`
- `startup.sh`
- `ecosystem.config.js`

## Startup Sequence (Container)

`startup.sh`:

1. Loads `/app/.env` if present.
2. Sets defaults (including `NEXT_PUBLIC_CINESOLVE_WATCH_URL` and `DATABASE_URL`).
3. Runs Prisma migrations and `prisma generate` for `cinesolve-watch`.
4. Starts both Next.js standalone servers via PM2.

Relevant files:
- `startup.sh`
- `cinesolve-watch/prisma/schema.prisma`

