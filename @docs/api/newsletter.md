# API & Routes: `newsletter/` App

Base (dev): `http://localhost:2355`

This app uses the Next.js **Pages Router** (`newsletter/src/pages`).

## UI Routes

| Method | Path | Purpose | Implementation |
|---|---|---|---|
| `GET` | `/` | Newsletter builder UI (select movies, write intro, send) | `newsletter/src/pages/index.tsx` |
| `GET` | `/preview` | Renders preview HTML and allows send | `newsletter/src/pages/preview.tsx` |
| `GET` | `/archive` | Admin archive UI (lists archived newsletters stored in watch app) | `newsletter/src/pages/archive.tsx` |

## API Routes

### `GET|PUT|DELETE /api/draft`

Persists the current newsletter draft (subject, introduction, selected items).

This API route is a proxy to the watch app (`{WATCH}/api/draft`) and includes the `x-api-key` header.

Auth / hardening:
- Requires internal access checks (same-origin; optional `NEWSLETTER_INTERNAL_TOKEN`).

Implementation:
- `newsletter/src/pages/api/draft.ts`

### `POST /api/fetch-content`

Fetches Notion content, optionally filtered by date.

- Request JSON body:
  - `{}` (fetch all)
  - `{ "fromDate": "YYYY-MM-DD", "toDate": "YYYY-MM-DD" }` (bounded; `toDate` optional)
- Response JSON body:
  - `{ movies: NotionMovie[], categories: { cinema: NotionMovie[], movies: NotionMovie[], tvShows: NotionMovie[] } }`

Implementation:
- `newsletter/src/pages/api/fetch-content.ts`
- `newsletter/src/lib/notion.ts`

### `POST /api/send-newsletter`

Generates HTML and either:
- returns a preview (`Preview-Only: true`), or
- archives + sends via Listmonk

Headers:
- Optional: `Preview-Only: true` (preview mode)

Request JSON body:
```json
{
  "introduction": "string (optional)",
  "movies": [],
  "subject": "string (required)"
}
```

Response (preview mode):
```json
{ "html": "<html>...</html>", "subject": "..." }
```

Response (send mode):
```json
{
  "success": true,
  "message": "Newsletter sent successfully! Campaign ID: ...",
  "canonicalUrl": "https://.../newsletters/<id>",
  "campaignId": "..."
}
```

Implementation:
- `newsletter/src/pages/api/send-newsletter.ts`
- `newsletter/src/lib/template.ts` (HTML generation + online banner)
- `newsletter/src/lib/archive.ts` (archive in watch app)
- `newsletter/src/lib/listmonk.ts` (send via Listmonk)

### `GET /api/preview`

Returns an HTML preview (content-type `text/html`) generated from Notion content without sending.

Implementation:
- `newsletter/src/pages/api/preview.ts`

### `POST /api/log`

Appends an entry to `newsletter/logs/cinesolve.log`.

Request JSON body:
```json
{ "level": "INFO|WARN|ERROR", "message": "..." }
```

Implementation:
- `newsletter/src/pages/api/log.ts`

### `DELETE /api/newsletters/[id]`

Deletes an archived newsletter by delegating to the watch app (`DELETE {WATCH}/api/newsletters/:id`).

Implementation:
- `newsletter/src/pages/api/newsletters/[id].ts`
- `newsletter/src/lib/archive.ts`

## External Services Used

- Notion API: content source (`NOTION_API_KEY`, `NOTION_DATABASE_ID`)
- Listmonk API: campaign creation + sending (`LISTMONK_*`)
- Watch app API: archive storage (`CINESOLVE_WATCH_URL` + `NEWSLETTER_API_KEY`)

## Internal Access Controls (Local App Hardening)

Sensitive API routes use a lightweight internal-access guard:
- Browser requests must be same-origin (CSRF-style protection).
- Optional token gate via `NEWSLETTER_INTERNAL_TOKEN`:
  - `x-internal-token: <token>` or
  - `Authorization: Bearer <token>`

Implementation:
- `newsletter/src/lib/internal-auth.ts`
