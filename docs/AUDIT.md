# Phase 1 — Audit of the uploaded project (before changes)

Audited: `free-tools.zip` (14 Nov 2026) and the live site https://www.toolora.click.

## Big finding: the zip is older than the live site

| Item | In zip | On live site |
|---|---|---|
| Background Remover | ❌ | ✅ in sitemap |
| Blog (index + 6 posts) | ❌ (nav "Blog" was a disabled label) | ✅ in sitemap |
| PNG to JPG | ❌ | ❌ |
| Watermark Remover (frontend) | ❌ | ❌ |
| Watermark backend (`C:\free-tools\watermark-ai`) + `best.pt` | ❌ not in zip | n/a |
| YouTube Transcript Generator | ❌ | ❌ |
| Admin panel / Supabase / supabase-js | ❌ | n/a |
| react-ga4 | ❌ not in package.json | — |
| vercel.json | ❌ | (unknown) |

Deploying the zip unchanged would have **deleted 7 URLs Google already knows** (/background-remover,
/blog, 6 posts → 404). Those pages were rebuilt so every live sitemap URL keeps working.
No GitHub repository for Toolora was reachable from this session.

## Tools

| Tool | Status in zip |
|---|---|
| Image Compressor, Image Resizer, JPG→PNG, JPG→PDF, PDF→JPG, PDF Compressor, Word Counter, QR Code, Percentage, Age, BMI | Working (browser-only) |
| Age Calculator | Bug: max selectable birth date was frozen at render time |
| BMI Calculator | Lint error (useless assignment) |
| Background Remover, PNG→JPG, Watermark Remover, YouTube Transcript | Missing |

## SEO / technical problems found

1. **Wrong domain everywhere**: canonical, og:url, og:image, sitemap `<loc>`, robots `Sitemap:` all used
   `https://toolora.com` — a domain you don't own.
2. **Hardcoded canonical in `index.html`** → every URL's raw HTML declared the homepage
   (`toolora.com/`) as canonical; the SPA then added a *second* canonical. This is the cause of
   *"Alternate page with proper canonical tag"* for /bmi-calculator, /percentage-calculator, etc.
3. **Client-side rendering only**: every URL returned the same title/description and an empty `<body>`.
4. **No vercel.json**: no non-www → www redirect, unknown URLs returned the app shell (soft 404).
5. `og-image.png` referenced but missing → broken social previews.
6. JSON-LD rendered as React text children → quotes HTML-escaped in prerendered output.
7. Tool pages had **no header/navigation**; footer links only to 8 tools; some "related" links irrelevant.
8. One 1.74 MB JavaScript bundle (no code-splitting).
9. Contact email `support@toolora.com` (domain not yours).
10. Windows-built `node_modules` in the zip (binaries not runnable on Linux/Vercel build).

## Live site checks (14 Nov 2026)

* `https://www.toolora.click/sitemap.xml` → valid XML, 24 URLs, correct `www.toolora.click` domain.
* `https://www.toolora.click/robots.txt` → allows all, correct sitemap URL.
* Homepage raw HTML → title only; **no meta description, no canonical** in the HTML Google first fetches.

## Not verifiable from here

Search Console data (indexed/not-indexed lists, last read date), Supabase project/policies, Vercel
dashboard settings, the original watermark backend and model.
