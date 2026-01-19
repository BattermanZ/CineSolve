# Workflows

This document describes the main end-to-end workflows for CineSolve using Mermaid diagrams.

## 1) Curate Content From Notion (Newsletter App)

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as Newsletter UI
  participant API as newsletter /api/fetch-content
  participant Notion as Notion API

  User->>UI: Select optional date range
  UI->>API: POST { fromDate?, toDate? }
  API->>Notion: Query database entries
  Notion-->>API: Paged results
  API-->>UI: movies + categories (cinema/movies/tvShows)
```

Implementation:
- `newsletter/src/pages/api/fetch-content.ts`
- `newsletter/src/lib/notion.ts`

## 2) Persist Draft (Newsletter App → Watch App)

```mermaid
sequenceDiagram
  autonumber
  participant UI as Newsletter UI
  participant NAPI as newsletter /api/draft
  participant WAPI as watch /api/draft
  participant DB as SQLite (watch)

  UI->>NAPI: GET
  NAPI->>WAPI: GET (x-api-key)
  WAPI->>DB: Read DraftNewsletter("current")
  DB-->>WAPI: Draft or null
  WAPI-->>NAPI: Draft JSON
  NAPI-->>UI: Draft JSON

  UI->>NAPI: PUT { subject, introduction, movies[] }
  NAPI->>WAPI: PUT (x-api-key)
  WAPI->>DB: Upsert DraftNewsletter("current")
  DB-->>WAPI: Saved draft
  WAPI-->>NAPI: Saved draft JSON
  NAPI-->>UI: Saved draft JSON

  UI->>NAPI: DELETE (after successful send)
  NAPI->>WAPI: DELETE (x-api-key)
  WAPI->>DB: Delete DraftNewsletter("current")
  WAPI-->>NAPI: { success: true }
  NAPI-->>UI: { success: true }
```

Implementation:
- `newsletter/src/pages/api/draft.ts` (proxy)
- `cinesolve-watch/app/api/draft/route.ts` (storage)
- `cinesolve-watch/prisma/schema.prisma` (`DraftNewsletter`)

## 3) Preview Newsletter (No Send)

```mermaid
sequenceDiagram
  autonumber
  participant UI as Newsletter UI
  participant Preview as newsletter /preview
  participant API as newsletter /api/send-newsletter

  UI->>Preview: Open preview page
  Preview->>API: POST (Preview-Only=true)
  API-->>Preview: { subject, html }
  Preview-->>UI: Render preview HTML
```

Implementation:
- `newsletter/src/pages/preview.tsx`
- `newsletter/src/pages/api/send-newsletter.ts`

## 4) Send Newsletter (Archive → Listmonk)

```mermaid
sequenceDiagram
  autonumber
  participant UI as Newsletter UI
  participant API as newsletter /api/send-newsletter
  participant Watch as watch /api/newsletters
  participant Listmonk as Listmonk API

  UI->>API: POST { subject, introduction, movies[] }
  API->>API: Generate HTML from template
  API->>Watch: POST /api/newsletters (x-api-key)
  Watch-->>API: { id, canonicalUrl }
  API->>API: Insert "view online" link using canonicalUrl
  API->>Listmonk: POST /campaigns
  Listmonk-->>API: { campaignId }
  API->>Listmonk: PUT /campaigns/{id}/status running
  Listmonk-->>API: OK
  API-->>UI: { success: true, campaignId, canonicalUrl }

  alt Listmonk send fails after archive
    API->>Watch: DELETE /api/newsletters/{id} (x-api-key)
    Watch-->>API: { success: true }
    API-->>UI: { success: false, error }
  end
```

Implementation:
- `newsletter/src/pages/api/send-newsletter.ts`
- `newsletter/src/lib/template.ts`
- `newsletter/src/lib/archive.ts`
- `newsletter/src/lib/listmonk.ts`
- `cinesolve-watch/app/api/newsletters/route.ts`
- `cinesolve-watch/app/api/newsletters/[id]/route.ts`

## 5) Public Archive Browsing (Watch App)

```mermaid
sequenceDiagram
  autonumber
  actor Reader
  participant WatchUI as Watch UI
  participant API as watch /api/newsletters
  participant DB as SQLite (watch)

  Reader->>WatchUI: GET /newsletters
  WatchUI->>API: GET /api/newsletters?page&limit
  API->>DB: Query newsletter metadata (paged)
  DB-->>API: List + pagination
  API-->>WatchUI: JSON response
  WatchUI-->>Reader: Render list

  Reader->>WatchUI: GET /newsletters/{id}
  WatchUI->>API: GET /api/newsletters/{id}
  API->>DB: Fetch newsletter HTML
  DB-->>API: Newsletter record
  API-->>WatchUI: Newsletter JSON
  WatchUI-->>Reader: Render stored HTML
```

Implementation:
- `cinesolve-watch/app/newsletters/page.tsx`
- `cinesolve-watch/app/newsletters/[id]/page.tsx`
- `cinesolve-watch/app/api/newsletters/route.ts`
- `cinesolve-watch/app/api/newsletters/[id]/route.ts`

## 6) “Where To Watch” Lookup (Watch App)

```mermaid
sequenceDiagram
  autonumber
  actor Reader
  participant WatchUI as Watch UI
  participant Cache as SQLite (StreamingCache)
  participant API as Movie of the Night API

  Reader->>WatchUI: GET /watch/{imdbId}
  WatchUI->>WatchUI: Validate imdbId format
  WatchUI->>Cache: Lookup cached streaming info
  alt Cache hit
    Cache-->>WatchUI: Cached data
    WatchUI-->>Reader: Render result
  else Cache miss
    WatchUI->>API: Fetch availability (rate-limited)
    API-->>WatchUI: Availability payload
    WatchUI->>Cache: Store result with expiresAt
    WatchUI-->>Reader: Render result
  end
```

Implementation:
- `cinesolve-watch/app/watch/[imdbId]/page.tsx`
- `cinesolve-watch/lib/streaming.ts`
- `cinesolve-watch/lib/cache.ts`

## Observability (Logs)

```mermaid
  flowchart TD
	  A[Container stdout/stderr] --> W[[WATCH logs]]
	  A --> N[[NEWSLETTER logs]]
	  W --> P1["Prefix: [WATCH]"]
	  N --> P2["Prefix: [NEWSLETTER]"]
	  W --> R1[x-request-id response header]
	  N --> R2[x-request-id response header]
	  R1 --> V1[Logged only when CINESOLVE_WATCH_LOG_VERBOSE=1]
	  R2 --> V2[Logged only when NEWSLETTER_LOG_VERBOSE=1]
```
