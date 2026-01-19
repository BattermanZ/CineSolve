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

The repo includes a multi-stage `Dockerfile` that builds both Next.js apps using `output: 'standalone'` and then runs them inside a **distroless, rootless** runtime image.

High-level stages:

1. Build `newsletter/` standalone output.
2. Build `cinesolve-watch/` standalone output and generate Prisma client.
3. Install **production** dependencies for `cinesolve-watch` (the distroless runtime needs Prisma CLI for migrations/generate).
4. Assemble a distroless runtime image and start both servers via `entrypoint.mjs`.

## Startup Sequence (Container)

`entrypoint.mjs`:

1. Loads `/app/.env` if present (otherwise uses container env).
2. Sets defaults (including `NEXT_PUBLIC_CINESOLVE_WATCH_URL` and `DATABASE_URL`).
3. Runs Prisma migrations and `prisma generate` for `cinesolve-watch`.
4. Starts both Next.js standalone servers (newsletter on `2355`, watch on `2356`).

Relevant files:
- `Dockerfile`
- `entrypoint.mjs`
- `cinesolve-watch/prisma.config.ts`
- `cinesolve-watch/prisma/schema.prisma`

## Required Environment Variables (Container)

Newsletter app:
- `NOTION_DATABASE_ID`
- `NOTION_API_KEY`
- `NEWSLETTER_API_KEY`
- `LISTMONK_API_URL` (optional default)
- `LISTMONK_API_USER`
- `LISTMONK_API_KEY`
- `LISTMONK_LIST_ID`
- `LISTMONK_FROM_EMAIL`

Watch app:
- `MOVIE_OF_NIGHT_API_HOST` (optional default)
- `MOVIE_OF_NIGHT_API_KEY`
- `NEWSLETTER_API_KEY` (used to validate `x-api-key` requests)
- `SETUP_TOKEN`

Shared / URLs:
- `NEXT_PUBLIC_CINESOLVE_WATCH_URL` (optional default; used to build canonical URLs)
- `CINESOLVE_WATCH_URL` (optional; defaults to `NEXT_PUBLIC_CINESOLVE_WATCH_URL`)
- `DATABASE_URL` (optional; defaults to `file:/app/cinesolve-watch/prisma/database/dev.db`)

## Logs (Single Container)

Both apps log to `stdout`/`stderr`.

To make interleaved logs readable:
- Watch logs are prefixed with `[WATCH]`
- Newsletter logs are prefixed with `[NEWSLETTER]`

Request IDs are still returned as an `x-request-id` response header, but they are only included in logs when verbose logging is enabled.
