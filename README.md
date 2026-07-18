# CineSolve

CineSolve turns a Notion database of movie and TV reviews into a curated email
newsletter and a public companion site where readers browse the archive,
subscribe, and find where to stream each title. It runs as two Next.js apps in
one monorepo: an internal builder for composing and sending issues, and a public
site for readers.

**Live:** the public site runs at [cine.battercloud.cc](https://cine.battercloud.cc).

## Overview

CineSolve is split into two applications:

- `newsletter/` (internal app, Next.js Pages Router)
  - Fetches content from Notion
  - Curates selections and introduction text
  - Generates newsletter HTML
  - Archives newsletters into the watch app
  - Sends campaigns through Listmonk
- `cinesolve-watch/` (public app, Next.js App Router)
  - Subscription page
  - Public newsletter archive
  - "Where to watch" pages by IMDb ID
  - SQLite/Prisma storage for archives, drafts, and streaming cache

## Core Features

### Newsletter App (`newsletter`)
- Notion content ingestion with optional date-range filtering
- Internal builder UI with date-based and manual selection modes
- Draft persistence (stored in watch app)
- Preview-only generation before sending
- Send flow with archive-first strategy and rollback on send failure

### Watch App (`cinesolve-watch`)
- Public subscribe form forwarding to a Listmonk subscription endpoint
- Public archive index and newsletter detail pages
- Streaming availability lookup via Movie of the Night API (RapidAPI)
- 30-day SQLite cache for streaming results

## Tech Stack

- Next.js 16
- TypeScript
- React 19
- Prisma + SQLite (`cinesolve-watch`)
- Notion API
- Listmonk API
- Tailwind CSS (`cinesolve-watch`)
- Material UI (`newsletter`)
- Vitest

## Repository Structure

```text
.
├── newsletter/              # Internal newsletter app (Pages Router)
├── cinesolve-watch/         # Public watch + archive app (App Router)
├── @docs/                   # Architecture, API and deployment docs
├── Dockerfile
├── docker_compose.yaml
└── entrypoint.mjs           # Container startup (migrations + both apps)
```

## Local Development

### Prerequisites
- Node.js `>=24`
- npm

### Node version setup

Use the repo-pinned Node major version:

```bash
nvm use
```

If Node 24 is not installed yet:

```bash
nvm install 24 && nvm use 24
```

### Install

```bash
npm install
npm run install-deps
```

### Run both apps

```bash
npm run dev
```

Dev URLs:
- Newsletter app: `http://localhost:2355`
- Watch app: `http://localhost:2356`

### Run apps individually

```bash
cd newsletter && npm run dev
cd cinesolve-watch && npm run dev
```

## Environment Variables

Copy `.env.example` to a root `.env` (or `.env.local` for local usage) and fill
in real values.

### Required for the newsletter flow

```env
NOTION_DATABASE_ID=
NOTION_API_KEY=
NEWSLETTER_API_KEY=

LISTMONK_API_URL=
LISTMONK_API_USER=
LISTMONK_API_KEY=
LISTMONK_LIST_ID=
LISTMONK_FROM_EMAIL=
```

### Required for the watch flow

```env
MOVIE_OF_NIGHT_API_KEY=
SETUP_TOKEN=
# Public subscribe form: the list UUID from your Listmonk instance's form page
LISTMONK_LIST_UUID=
```

### Optional / shared

```env
NEXT_PUBLIC_CINESOLVE_WATCH_URL=http://localhost:2356
CINESOLVE_WATCH_URL=http://localhost:2356
MOVIE_OF_NIGHT_API_HOST=streaming-availability.p.rapidapi.com
DATABASE_URL=file:./prisma/database/dev.db

# Optional logging controls
NEWSLETTER_LOG_VERBOSE=0
NEWSLETTER_LOG_FORMAT=human
CINESOLVE_WATCH_LOG_VERBOSE=0
CINESOLVE_WATCH_LOG_FORMAT=human
```

## Main Workflows

1. Fetch reviews from Notion (`newsletter`)
2. Curate content and save/load draft (`newsletter` -> `cinesolve-watch` draft API)
3. Preview generated HTML (`newsletter`)
4. Send newsletter:
   - generate HTML
   - archive in `cinesolve-watch`
   - inject canonical "view online" link
   - create/start Listmonk campaign
   - rollback archive if send fails
5. Readers browse archive/subscribe/watch on `cinesolve-watch`

## Data Model (`cinesolve-watch`)

Prisma models in `cinesolve-watch/prisma/schema.prisma`:
- `Newsletter`
- `DraftNewsletter`
- `StreamingCache`
- `ApiKey`

## Tests

Run per app:

```bash
cd newsletter && npm test
cd cinesolve-watch && npm test
```

## Docker / Production

The project includes a multi-stage `Dockerfile` that builds both apps and runs
them in one distroless container.

Container startup (`entrypoint.mjs`) does:
1. Load `/app/.env` (if present)
2. Validate required env vars
3. Run Prisma migrations/generate for `cinesolve-watch`
4. Start:
   - newsletter on `2355`
   - cinesolve-watch on `2356`

Use the included compose file:

```bash
docker compose -f docker_compose.yaml up -d
```

## Additional Documentation

See `@docs/`:
- `@docs/README.md`
- `@docs/architecture.md`
- `@docs/workflows.md`
- `@docs/api/newsletter.md`
- `@docs/api/cinesolve-watch.md`
- `@docs/deployment.md`

## License

GNU Affero General Public License v3.0 (AGPL-3.0). See `LICENSE`.
