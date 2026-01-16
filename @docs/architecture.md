# Architecture

## High-Level Overview

CineSolve is split into two Next.js applications with a shared purpose:

- `newsletter/`: internal “admin” app that pulls review content from Notion, generates newsletter HTML, and sends campaigns via Listmonk.
- `cinesolve-watch/`: public-facing app that hosts:
  - a subscription form
  - a public newsletter archive (rendered from stored HTML)
  - “where to watch” pages powered by the Movie of the Night (RapidAPI) API

This separation is also called out as a security boundary (see `documentation/SECURITY.md`).

## Components

### 1) Notion (Source of Truth for Content)

Used only by `newsletter/` to fetch the movie/TV entries and associated metadata (title, ratings, Notion page URL, IMDb ID, etc.).

Key code:
- `newsletter/src/lib/notion.ts`

### 2) Newsletter Generator (HTML)

The newsletter email body is generated as HTML based on selected Notion entries.

Key code:
- `newsletter/src/lib/template.ts`

### 3) Newsletter Sender (Listmonk)

`newsletter/` creates and starts a Listmonk campaign:
- `POST /campaigns` (create campaign)
- `PUT /campaigns/:id/status` with `{ status: "running" }` (start send)

Key code:
- `newsletter/src/lib/listmonk.ts`

### 4) Archive API + Storage (Watch App)

Before sending, the newsletter HTML is archived into `cinesolve-watch` (SQLite via Prisma).
That stored HTML is used to render the public archive pages.

Key code:
- `cinesolve-watch/prisma/schema.prisma`
- `cinesolve-watch/app/api/newsletters/route.ts`
- `cinesolve-watch/app/api/newsletters/[id]/route.ts`
- `cinesolve-watch/app/newsletters/page.tsx`
- `cinesolve-watch/app/newsletters/[id]/page.tsx`

### 5) Streaming Availability Lookup (Watch App)

The watch app fetches streaming availability by IMDb ID from the Movie of the Night API (RapidAPI) and caches results in SQLite.

Key code:
- `cinesolve-watch/lib/streaming.ts`
- `cinesolve-watch/lib/cache.ts`
- `cinesolve-watch/prisma/schema.prisma`

## Data Stores

- `cinesolve-watch`: SQLite (Prisma models: `Newsletter`, `StreamingCache`, `ApiKey`) (`cinesolve-watch/prisma/schema.prisma`)
- `newsletter`: no local DB in this repo; it uses external systems (Notion + Listmonk) and calls the watch app for archival.

## Trust Boundaries / Auth

- Public endpoints (expected unauthenticated):
  - `cinesolve-watch` UI pages: `/subscribe`, `/newsletters`, `/newsletters/[id]`, `/watch/[imdbId]`
  - `cinesolve-watch` API: `POST /api/subscribe`, `GET /api/newsletters`, `GET /api/newsletters/[id]`
- Protected endpoints (require `x-api-key` header equal to `NEWSLETTER_API_KEY`):
  - `cinesolve-watch` API: `POST /api/newsletters`, `DELETE /api/newsletters/[id]`, `POST /api/cleanup`

Implementation:
- `cinesolve-watch/lib/auth.ts` (timing-safe compare)

