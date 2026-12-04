// =====================================================================
// Build step 3/3: writes one static HTML file per public route, plus
// sitemap.xml, 404.html and the admin shell.
//
//   npm run build  =  vite build  →  vite build --ssr  →  node scripts/prerender.mjs
//
// Why: Toolora is a client-side React app. Before this step every URL
// returned the same index.html (same title, a canonical pointing at the
// homepage on the wrong domain, empty <body>). Now Google receives the
// correct title, description, canonical and the full page content for
// each URL without running JavaScript.
// =====================================================================

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadEnv } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ssrEntry = path.join(root, "dist-ssr", "entry-server.js");

const env = { ...loadEnv("production", root, "VITE_"), ...process.env };

const { render, ALL_PAGES, TOOLS, isToolAvailable, resolveSeo, headTagsToHtml, SITE_URL } = await import(
  pathToFileURL(ssrEntry).href
);

const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
if (!template.includes("<!--seo-head-->") || !template.includes("<!--app-html-->")) {
  throw new Error("dist/index.html is missing the <!--seo-head--> or <!--app-html--> placeholder");
}

// ---------- Admin overrides from Supabase (optional) ----------
async function loadOverrides() {
  const url = (env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.log("prerender: Supabase env not set – using code defaults for SEO");
    return { global: {}, pages: new Map() };
  }
  const get = async (q) => {
    const res = await fetch(`${url}/rest/v1/${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`${q}: HTTP ${res.status}`);
    return res.json();
  };
  try {
    const [g, p] = await Promise.all([get("seo_global_settings?id=eq.1&select=*"), get("page_seo?select=*")]);
    console.log(`prerender: loaded ${p.length} page SEO override(s) from Supabase`);
    return { global: g[0] || {}, pages: new Map(p.map((r) => [r.route, r])) };
  } catch (err) {
    // Never fail a deploy because the admin database is unreachable.
    console.warn(`prerender: could not load Supabase overrides (${err.message}) – using code defaults`);
    return { global: {}, pages: new Map() };
  }
}

const overrides = await loadOverrides();

const fileFor = (route) => (route === "/" ? "index.html" : `${route.slice(1)}.html`);

function writePage(route, appHtml, seo, { notFound = false } = {}) {
  let html = template.replace("<!--seo-head-->", headTagsToHtml(seo)).replace("<!--app-html-->", appHtml);
  // 404.html is served for ANY unknown URL, so the client must render it fresh
  // instead of hydrating (e.g. /blog/wrong-slug renders different markup).
  if (notFound) html = html.replace('<div id="root">', '<div id="root" data-not-found="true">');
  const out = path.join(dist, fileFor(route));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}

const sitemapEntries = [];
let count = 0;

for (const page of ALL_PAGES) {
  const available = !TOOLS.includes(page) || isToolAvailable(page, env);
  const seo = resolveSeo(page.path, {
    explicit: { noIndex: !available },
    page: overrides.pages.get(page.path) || {},
    global: overrides.global,
  });
  const appHtml = await render(page.path);
  if (!appHtml.includes("<h1")) console.warn(`prerender: WARNING ${page.path} rendered without an <h1>`);
  writePage(page.path, appHtml, seo);
  count++;

  if (seo.indexable && seo.canonical === (page.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${page.path}`)) {
    sitemapEntries.push({ loc: seo.canonical, lastmod: page.date, priority: page.priority });
  }
}

// 404 page — Vercel serves dist/404.html with HTTP 404 for unknown URLs.
{
  const seo = resolveSeo("/404", {
    explicit: { title: "Page Not Found | Toolora", description: "This page could not be found.", noIndex: true },
  });
  writePage("/404", await render("/__not-found__"), seo, { notFound: true });
}

// Admin shell — client-rendered, never indexed.
{
  const seo = resolveSeo("/admin", {
    explicit: { title: "Toolora Admin", description: "Toolora administration.", noIndex: true },
  });
  writePage("/admin", "", seo);
}

// ---------- sitemap.xml ----------
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapEntries.map(
    (e) =>
      `  <url>\n    <loc>${e.loc}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ""}${
        e.priority ? `\n    <priority>${e.priority.toFixed(1)}</priority>` : ""
      }\n  </url>`
  ),
  "</urlset>",
  "",
].join("\n");
fs.writeFileSync(path.join(dist, "sitemap.xml"), xml);

console.log(`prerender: wrote ${count} pages, 404.html, admin.html and sitemap.xml (${sitemapEntries.length} URLs)`);
