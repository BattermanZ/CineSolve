# Workflows

## 1) Curate Content From Notion (Newsletter App)

1. User opens the newsletter UI (`newsletter/src/pages/index.tsx`).
2. UI calls `POST /api/fetch-content` with either:
   - `{}` to fetch all items, or
   - `{ fromDate, toDate }` to fetch a date-bounded set.
3. Server queries Notion and returns:
   - a flattened `movies` list
   - categorized lists (`cinema`, `movies`, `tvShows`)

Endpoints and code:
- `newsletter/src/pages/api/fetch-content.ts`
- `newsletter/src/lib/notion.ts`

## 2) Preview Newsletter (Newsletter App)

1. UI stores selection + introduction in localStorage (`previewData`).
2. Preview page calls `POST /api/send-newsletter` with header `Preview-Only: true`.
3. Server returns `{ html, subject }` without sending anything.

Endpoints and code:
- `newsletter/src/pages/preview.tsx`
- `newsletter/src/pages/api/send-newsletter.ts`

## 3) Send Newsletter (Archive → Listmonk)

This is the “send” happy-path:

1. Newsletter app generates HTML from selected movies.
2. Newsletter app archives the HTML in the watch app by calling `POST {WATCH}/api/newsletters` (authenticated via `x-api-key`).
3. Newsletter app inserts an “online view” banner into the HTML using the returned `canonicalUrl`.
4. Newsletter app creates + starts a Listmonk campaign.

Rollback behavior:
- If Listmonk send fails after archiving, the newsletter app attempts to delete the archived newsletter by calling `DELETE {WATCH}/api/newsletters/:id` (also authenticated via `x-api-key`).

Endpoints and code:
- `newsletter/src/pages/api/send-newsletter.ts`
- `newsletter/src/lib/archive.ts`
- `newsletter/src/lib/template.ts` (online banner)
- `newsletter/src/lib/listmonk.ts`
- `cinesolve-watch/app/api/newsletters/route.ts`
- `cinesolve-watch/app/api/newsletters/[id]/route.ts`

## 4) Public Archive Browsing (Watch App)

1. User visits `/newsletters` which queries the database server-side.
2. User clicks a newsletter to view `/newsletters/[id]`.
3. The watch app renders stored HTML (with some layout transformations) server-side.

Code:
- `cinesolve-watch/app/newsletters/page.tsx`
- `cinesolve-watch/app/newsletters/[id]/page.tsx`
- `cinesolve-watch/prisma/schema.prisma`

## 5) “Where To Watch” Lookup (Watch App)

1. User visits `/watch/[imdbId]`.
2. Server validates IMDb ID format.
3. Server checks cache (`StreamingCache`).
4. If not cached, server rate-limits and calls the Movie of the Night API.
5. Server transforms the response, stores it in cache (30 days), and renders a country-grouped view.

Code:
- `cinesolve-watch/app/watch/[imdbId]/page.tsx`
- `cinesolve-watch/lib/streaming.ts`
- `cinesolve-watch/lib/cache.ts`

