# Toolora — Free Online Tools

https://www.toolora.click · React 19 + Vite + Bootstrap 5 · prerendered for SEO · Vercel

## Quick start

```bash
npm ci
cp .env.example .env.local   # optional: Supabase + watermark backend URLs
npm run dev                  # development
npm run check                # lint + tests + production build
```

## How it fits together

| Piece | Where |
|---|---|
| All pages, SEO titles/descriptions, keywords, related links | `src/data/routes.js` (single source of truth) |
| Canonical domain | `src/data/site.js` → `https://www.toolora.click` |
| Static HTML per page + sitemap.xml + 404 | `scripts/prerender.mjs` (runs in `npm run build`) |
| Per-page metadata in the browser | `src/components/SEO.jsx` + `src/lib/seo.js` |
| Admin panel (`/admin`) | `src/pages/admin/*`, Supabase migration in `supabase/migrations/` |
| YouTube transcript API | `api/transcript.js` (Vercel function) |
| Watermark Remover API | `backend/watermark-ai/detector` (FastAPI, deploy separately) |
| Routing, redirects, headers | `vercel.json` |

**Adding a page:** add it to `src/data/routes.js` and a `<Route>` in `src/App.jsx` — the sitemap, prerendered HTML,
footer and admin panel pick it up automatically.

## Docs

* `docs/FINAL-REPORT.md` — what was wrong, what changed, what's tested, what's left
* `docs/SETUP-AND-DEPLOY.md` — Supabase, Vercel, Google Search Console steps
* `docs/SEO-REPORT.md` — keyword research and mapping
* `docs/AUDIT.md` — audit of the uploaded project
