# Setup, Deployment & Google Search Console

## 1. Local development

```bash
npm ci
cp .env.example .env.local      # fill in Supabase values (optional)
npm run dev                      # http://localhost:5173
npm run check                    # lint + tests + production build
npm run preview                  # serve the production build
```

`npm run build` runs three steps: client build → server build → `scripts/prerender.mjs`, which writes
one HTML file per page plus `sitemap.xml`, `404.html` and `admin.html` into `dist/`.

> The old `node_modules` folder in the zip was built on Windows and is not included. Run `npm ci`.

## 2. Supabase (admin panel)

1. Supabase → **SQL Editor** → paste and run `supabase/migrations/20261114000000_toolora_seo.sql`.
   It keeps your `profiles` table and existing policies, adds 4 SEO tables with RLS, and blocks
   self-promotion of roles. Safe to run twice.
2. Check your admin row: `select id, full_name, role, status from public.profiles;`
   → `role = super_admin`, `status = Active`. Its `id` must equal the user's id in **Authentication → Users**.
3. Supabase → **Project Settings → API**: copy the **Project URL** and the **anon / publishable** key
   (never the `service_role` / secret key).
4. Vercel → Project → **Settings → Environment Variables** (Production + Preview):
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Paste without quotes or spaces.
5. **Redeploy.** Vite bakes `VITE_*` values in at build time, so new variables do nothing until a new build.
6. Open `https://www.toolora.click/admin` and sign in.

### "Invalid API key" — causes, in order of likelihood
1. Variables not named exactly `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (Vite ignores other names).
2. Key copied with a quote, space or line break.
3. URL from one project, key from another (the admin login now detects this and says so).
4. Variables added in Vercel but no redeploy afterwards.
5. A rotated/legacy key: Supabase → API keys → copy the current one.

### Optional: auto-rebuild when SEO changes
Admin edits apply to visitors immediately; Google's static HTML updates on the next build. To automate:
Vercel → Settings → Git → **Deploy Hooks** → create one → Supabase → **Database → Webhooks** → on
INSERT/UPDATE/DELETE of `page_seo` and `seo_global_settings`, POST to the hook URL.
(Keep the hook URL secret — it is not stored in the code.)

## 3. Vercel

`vercel.json` is included: clean URLs, real 404 status for unknown URLs, `/admin` rewrite, correct
`Content-Type` for `sitemap.xml`/`robots.txt`, long caching for hashed assets, and a 308 redirect
from `toolora.click` → `www.toolora.click`.

In Vercel → **Settings → Domains**:
* `www.toolora.click` = primary (production) domain.
* `toolora.click` → **Redirect to** `www.toolora.click` (308).
* The `*.vercel.app` domain cannot be redirected for previews; that's fine — every page's canonical points
  to `www.toolora.click`, so Google treats vercel.app URLs as duplicates.

`/api/transcript` (YouTube) is a Vercel Serverless Function in `api/` — no extra setup, works on the free plan.

## 4. Google Search Console — do these after deploying

I can't access your Search Console account, so these are manual:

1. Open `https://www.toolora.click/sitemap.xml` — it must show **26 URLs**, all starting with
   `https://www.toolora.click/` (27 once the watermark backend is live).
2. Search Console → property `https://www.toolora.click/` → **Sitemaps** → remove the old `sitemap.xml`
   entry → submit `sitemap.xml` again. "Couldn't fetch" can stay for a few hours to days on a new property
   even when the file is fine; re-check after 24–48 h.
3. **URL Inspection** → enter the homepage → **Test live URL** → check *Page fetch: Successful*,
   *User-declared canonical* = the same URL → **Request indexing**. Repeat for the P1 pages (quota ≈ 10/day):
   `/youtube-transcript-generator`, `/percentage-calculator`, `/age-calculator`, `/png-to-jpg`,
   `/jpg-to-png`, `/pdf-to-jpg`, `/bmi-calculator`, `/image-resizer`, `/background-remover`.
4. Recommended: add a **Domain property** (`toolora.click`, DNS TXT verification) so www, non-www and http
   are reported together.
5. **Pages** report, how to read it after the fix:
   * *Alternate page with proper canonical tag* for `toolora.click/...`, `http://...` or `*.vercel.app/...`
     URLs → **expected and correct**; nothing to do.
   * The same status for a `https://www.toolora.click/...` URL → was caused by the old canonical; use
     *Validate fix* — it clears after recrawl.
   * *Discovered/Crawled – currently not indexed* → normal for a new site; improves with time, content and links.
   * `/watermark-remover` stays *noindex* until the backend is deployed — intentional.
6. Pages that should **not** be indexed: `/admin*`, the 404 page, and `/watermark-remover` until it works.

## 5. Watermark backend

See `backend/watermark-ai/detector/README.md`. After deploying it, set `VITE_WATERMARK_API_URL` in Vercel
and add your site origin to the backend's `ALLOWED_ORIGINS`, then redeploy the site.
