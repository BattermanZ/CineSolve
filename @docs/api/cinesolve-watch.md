# API & Routes: `cinesolve-watch/` App

Base (dev): `http://localhost:2356`

This app uses the Next.js **App Router** (`cinesolve-watch/app`).

## UI Routes

| Method | Path | Purpose | Implementation |
|---|---|---|---|
| `GET` | `/` | Redirects to `/subscribe` | `cinesolve-watch/app/page.tsx` |
| `GET` | `/subscribe` | Subscription landing + form | `cinesolve-watch/app/subscribe/page.tsx` |
| `GET` | `/newsletters` | Public newsletter archive index | `cinesolve-watch/app/newsletters/page.tsx` |
| `GET` | `/newsletters/[id]` | Public newsletter detail (renders stored HTML) | `cinesolve-watch/app/newsletters/[id]/page.tsx` |
| `GET` | `/watch/[imdbId]` | “Where to watch” by IMDb ID | `cinesolve-watch/app/watch/[imdbId]/page.tsx` |

## API Routes

### `GET|PUT|DELETE /api/draft`

Stores the current newsletter draft (subject, introduction, selected movies) in SQLite.

Auth:
- Requires `x-api-key` header equal to server env `NEWSLETTER_API_KEY`.

Notes:
- Uses a fixed draft ID (`"current"`), so there is only one persisted draft at a time.

Implementation:
- `cinesolve-watch/app/api/draft/route.ts`
- `cinesolve-watch/prisma/schema.prisma` (`DraftNewsletter` model)

### `POST /api/subscribe`

Forwards a subscription request to a Listmonk “subscription form” endpoint.

- Request body: `multipart/form-data`
  - `email` (required)
  - `name` (optional)
- Response: `{ "success": true }` or `{ "error": "..." }`

Configuration:
- Uses `LISTMONK_API_URL` to derive the Listmonk host (strips trailing `/api` if present).
- The List UUID (`l=`) is currently hardcoded in code.

Implementation:
- `cinesolve-watch/app/api/subscribe/route.ts`

### `GET /api/newsletters`

Returns a paginated list of newsletters (metadata only).

Query params:
- `page` (default `1`)
- `limit` (default `10`)

Response:
```json
{
  "newsletters": [{ "id": "...", "title": "...", "sentAt": "...", "createdAt": "..." }],
  "pagination": { "total": 123, "pages": 13, "current": 1, "limit": 10 }
}
```

Implementation:
- `cinesolve-watch/app/api/newsletters/route.ts`

### `POST /api/newsletters`

Creates (archives) a newsletter record.

Auth:
- Requires `x-api-key` header equal to server env `NEWSLETTER_API_KEY`.

Request JSON body:
```json
{ "title": "string", "html": "string", "sentAt": "ISO-8601 datetime string" }
```

Response JSON body:
- persisted newsletter fields plus `canonicalUrl`:
```json
{ "id": "...", "title": "...", "html": "...", "sentAt": "...", "createdAt": "...", "canonicalUrl": "https://.../newsletters/<id>" }
```

Implementation:
- `cinesolve-watch/app/api/newsletters/route.ts`
- `cinesolve-watch/lib/auth.ts`
- `cinesolve-watch/lib/db.ts`
- `cinesolve-watch/prisma/schema.prisma` (`Newsletter` model)

### `GET /api/newsletters/[id]`

Returns a single newsletter (includes `html`).

Auth:
- No API key required (public read).

Implementation:
- `cinesolve-watch/app/api/newsletters/[id]/route.ts`

### `DELETE /api/newsletters/[id]`

Deletes a newsletter by id.

Auth:
- Requires `x-api-key` header equal to server env `NEWSLETTER_API_KEY`.

Response:
```json
{ "success": true }
```

Implementation:
- `cinesolve-watch/app/api/newsletters/[id]/route.ts`
- `cinesolve-watch/lib/auth.ts`

### `OPTIONS /api/newsletters/[id]`

CORS preflight handler.

Implementation:
- `cinesolve-watch/app/api/newsletters/[id]/route.ts`

### `POST /api/cleanup`

Deletes expired streaming cache entries (intended for a CRON job).

Auth:
- Requires `x-api-key` header equal to server env `NEWSLETTER_API_KEY`.

Response:
```json
{ "success": true }
```

Implementation:
- `cinesolve-watch/app/api/cleanup/route.ts`
- `cinesolve-watch/lib/cache.ts`

### `GET /api/setup`

Ensures an `ApiKey` record exists in the database for `NEWSLETTER_API_KEY`.

Auth:
- Requires `x-api-key` header equal to server env `NEWSLETTER_API_KEY`.
- Requires `x-setup-token` header equal to server env `SETUP_TOKEN`.

Implementation:
- `cinesolve-watch/app/api/setup/route.ts`
- `cinesolve-watch/prisma/schema.prisma` (`ApiKey` model)

### `GET /api/health`

Health check:
- checks DB connectivity (counts newsletters)
- checks that an active `ApiKey` record exists for `newsletter-app`

Implementation:
- `cinesolve-watch/app/api/health/route.ts`

## Middleware Behavior (All Routes)

The app applies a global Edge middleware (Next 16 “proxy” convention) that:
- enforces a request size limit for write methods
- rate-limits `/api/*`
- sets CORS and security headers

Implementation:
- `cinesolve-watch/proxy.ts`

## Response Headers

For API routes, the server sets an `x-request-id` response header for correlation. The request id is only included in logs when verbose logging is enabled (`CINESOLVE_WATCH_LOG_VERBOSE=1`).
