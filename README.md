# CineSolve

![Version](https://img.shields.io/badge/version-2.5.0-blue)
![Node](https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white)
![Docker](https://img.shields.io/badge/docker-ready-2496ED?logo=docker&logoColor=white)
![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue)

CineSolve turns a Notion database of movie and TV reviews into a curated
email newsletter and a public companion site. One person curates picks in
Notion; readers get a newsletter and a browsable archive with "where to
watch" links for each title.

It ships as two Next.js apps in one repo: an internal builder for composing
and sending issues, and a public site for subscribing, browsing the archive,
and looking up streaming availability.

**Live:** [cine.battercloud.cc](https://cine.battercloud.cc)

## Highlights

- Pulls reviews straight from a Notion database, no separate CMS to maintain
- Internal builder for picking titles by date range or by hand, with draft
  save/resume before you send
- Send flow archives the issue first and rolls back the archive if the send
  to Listmonk fails, so the public archive never gets ahead of what actually
  went out
- Public archive and subscribe page, plus per-title "where to watch" pages
  backed by a 30-day streaming-availability cache
- Single distroless Docker image runs both apps together with one entrypoint

## Who this is for

Built for one person (or a small team) running their own movie/TV review
newsletter who already keeps reviews in Notion and sends mail through
Listmonk.

It is not a multi-tenant platform: there is one admin account, hardcoded as
`admin`, no user table, and no per-user permissions. It is not a hosted
service either, you run and maintain your own instance, Notion integration,
and Listmonk instance.

## Quick start

### Prerequisites

- Node.js `>=24`
- A Notion integration with access to your reviews database
- A running Listmonk instance
- A Movie of the Night (RapidAPI) key for streaming lookups

### Local development

```bash
nvm use            # or: nvm install 24 && nvm use 24
npm install
npm run install-deps
cp .env.example .env   # fill in real values, see Configuration below
npm run dev
```

- Newsletter app: `http://localhost:2355`
- Watch app: `http://localhost:2356`

Run an app on its own:

```bash
cd newsletter && npm run dev
cd cinesolve-watch && npm run dev
```

### Docker

```bash
cp .env.example .env   # fill in real values
docker compose -f docker_compose.yaml up -d
```

The container runs Prisma migrations, then starts newsletter on `2355` and
the watch app on `2356` behind one entrypoint (`entrypoint.mjs`).

## Safety and defaults

- **The newsletter builder has no login by default.** Session auth only
  activates if you set both `NEWSLETTER_ADMIN_PASSWORD_HASH` and
  `NEWSLETTER_SESSION_SECRET`. Without them, anyone who can reach the app's
  URL can compose and send newsletters. Set both before exposing it beyond
  localhost.
- **Session cookies are `Secure` by default.** `NEWSLETTER_SESSION_COOKIE_SECURE`
  only turns that off for HTTP-only LAN deployments. Turning it off means the
  session cookie travels in plaintext, fine on a trusted private network,
  never over the public internet.
- **`SETUP_TOKEN` is a one-time bootstrap secret.** It gates the watch app's
  `/api/setup` endpoint, which wires the newsletter app's API key into the
  watch app's database on first run. Keep it secret; it is not needed after
  setup.
- **Single admin, no accounts.** There is no user management. Anyone with the
  admin password (or unauthenticated access, if auth isn't configured) has
  full control of the newsletter builder.

## Configuration

Copy `.env.example` to `.env` and fill in real values. Full variable list and
defaults live in `.env.example`; the ones you need to set yourself:

| Variable | Purpose |
|---|---|
| `NOTION_DATABASE_ID`, `NOTION_API_KEY` | Read access to your reviews database |
| `NEWSLETTER_API_KEY` | Server-to-server key the newsletter app uses to call the watch app's API |
| `NEWSLETTER_ADMIN_PASSWORD_HASH`, `NEWSLETTER_SESSION_SECRET` | Enable login for the newsletter builder (see Safety above) |
| `LISTMONK_API_URL`, `LISTMONK_API_USER`, `LISTMONK_API_KEY`, `LISTMONK_LIST_ID`, `LISTMONK_FROM_EMAIL` | Send campaigns through your Listmonk instance |
| `LISTMONK_LIST_UUID` | List UUID from Listmonk's public subscribe form, used by the watch app's subscribe page |
| `MOVIE_OF_NIGHT_API_KEY` | Streaming availability lookups (RapidAPI) |
| `SETUP_TOKEN` | One-time bootstrap secret for the watch app's `/api/setup` |
| `CINESOLVE_API_KEY_PEPPER` | Pepper used when hashing API keys for storage |

Everything else (ports, log format/verbosity, proxy-header trust, rate-limit
behavior, the watch app's public URL) has a working default in
`.env.example`.

## Repository structure

```text
.
├── newsletter/              # Internal newsletter builder (Pages Router)
├── cinesolve-watch/         # Public archive, subscribe, and watch app (App Router)
├── @docs/                   # Architecture, API, and deployment docs
├── Dockerfile
├── docker_compose.yaml
└── entrypoint.mjs           # Container startup (migrations + both apps)
```

## Tech stack

Next.js 16, React 19, TypeScript, Prisma + SQLite (`cinesolve-watch`), Notion
API, Listmonk API, Tailwind CSS, Material UI, Vitest.

## Main workflow

1. Newsletter app fetches candidate reviews from Notion.
2. You curate the issue (date range or manual picks) and can save a draft.
3. Preview the generated HTML before sending.
4. On send: generate HTML, archive it in the watch app, inject the canonical
   "view online" link, then create and start the Listmonk campaign. If the
   send fails, the archive entry is rolled back so the public archive stays
   consistent with what subscribers actually received.
5. Readers subscribe, browse the archive, and look up streaming availability
   on the watch app.

## Tests

```bash
cd newsletter && npm test
cd cinesolve-watch && npm test
```

## Further reading

See [`@docs/`](@docs/README.md):
- [`architecture.md`](@docs/architecture.md)
- [`workflows.md`](@docs/workflows.md)
- [`api/newsletter.md`](@docs/api/newsletter.md)
- [`api/cinesolve-watch.md`](@docs/api/cinesolve-watch.md)
- [`deployment.md`](@docs/deployment.md)

## License

GNU Affero General Public License v3.0 (AGPL-3.0). See [`LICENSE`](LICENSE).
