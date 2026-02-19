# CineSolve Docs

CineSolve is a two-app Node/Next.js project:

- `newsletter/` (Next.js Pages Router): internal UI to curate content from Notion, generate HTML newsletters, archive them, and send them via Listmonk.
- `cinesolve-watch/` (Next.js App Router): public site for subscribing, browsing the newsletter archive, and “where to watch” lookup pages.

## What to Read

- [`architecture.md`](architecture.md): components, responsibilities, boundaries
- [`workflows.md`](workflows.md): end-to-end workflows (send newsletter, archive, streaming lookup)
- [`api/newsletter.md`](api/newsletter.md): all `newsletter/` routes (UI + API)
- [`api/cinesolve-watch.md`](api/cinesolve-watch.md): all `cinesolve-watch/` routes (UI + API)
- [`deployment.md`](deployment.md): dev and Docker/container orchestration

## Ports (Dev Defaults)

- Newsletter app: `http://localhost:2355` (`newsletter/package.json`)
- Watch app: `http://localhost:2356` (`cinesolve-watch/package.json`)
- Root `npm run dev` runs both concurrently (`package.json`)
