// =====================================================================
// SEO resolution shared by the browser (SEO component) and the build
// (scripts/prerender.mjs). Keeping one function guarantees the static
// HTML Google fetches and the client-rendered page always agree.
//
// Priority (highest first):
//   1. page-specific admin override (Supabase table page_seo)
//   2. explicit props passed to <SEO />
//   3. code defaults from src/data/routes.js
//   4. global admin settings (Supabase table seo_global_settings)
//   5. DEFAULT_SEO in src/data/site.js
// Global settings never overwrite a page's own title/description.
// =====================================================================

import { SITE_NAME, SITE_URL, DEFAULT_SEO, absoluteUrl } from "../data/site.js";
import { findPage, categoryTitle } from "../data/routes.js";

const pick = (...values) => values.find((v) => v !== undefined && v !== null && v !== "");

export function resolveSeo(path, { explicit = {}, page = {}, global = {} } = {}) {
  const registry = findPage(path);
  const base = registry?.seo || {};

  const title = pick(page.seo_title, explicit.title, base.title, global.default_title, DEFAULT_SEO.title);
  const description = pick(
    page.meta_description,
    explicit.description,
    base.description,
    global.default_description,
    DEFAULT_SEO.description
  );

  // Canonical is always on the preferred domain. An admin may set a custom
  // canonical, but only absolute URLs on www.toolora.click are accepted, so a
  // typo can never point Google at another domain again.
  let canonical = absoluteUrl(explicit.canonical || path);
  if (page.canonical_url && page.canonical_url.startsWith(SITE_URL)) canonical = page.canonical_url;

  const robotsIndex = pick(page.robots_index, explicit.noIndex ? false : undefined, global.default_robots_index, true);
  const robotsFollow = pick(page.robots_follow, global.default_robots_follow, true);

  const ogImage = absoluteUrl(pick(page.og_image, global.default_og_image, DEFAULT_SEO.ogImage));

  return {
    path,
    registry,
    siteName: pick(global.site_name, SITE_NAME),
    title,
    description,
    canonical,
    robots: `${robotsIndex ? "index" : "noindex"}, ${robotsFollow ? "follow" : "nofollow"}`,
    indexable: robotsIndex !== false,
    ogTitle: pick(page.og_title, title),
    ogDescription: pick(page.og_description, description),
    ogImage,
    ogType: path.startsWith("/blog/") ? "article" : "website",
    twitterCard: DEFAULT_SEO.twitterCard,
    twitterTitle: pick(page.twitter_title, page.og_title, title),
    twitterDescription: pick(page.twitter_description, page.og_description, description),
    twitterImage: absoluteUrl(pick(page.twitter_image, page.og_image, ogImage)),
    twitterSite: global.twitter_handle || "",
  };
}

// Structured data generated from the registry (FAQ schema lives inside pages).
export function buildSchemas(seo) {
  const { registry, path } = seo;
  const schemas = [];

  if (path === "/") {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: seo.siteName,
      url: `${SITE_URL}/`,
      description: seo.description,
    });
    schemas.push({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: seo.siteName,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/favicon.svg`,
    });
    return schemas;
  }

  if (!registry) return schemas;

  const crumbs = [{ name: "Home", url: `${SITE_URL}/` }];
  if (registry.category) crumbs.push({ name: categoryTitle(registry.category), url: `${SITE_URL}/#tools` });
  if (path.startsWith("/blog/")) crumbs.push({ name: "Blog", url: `${SITE_URL}/blog` });
  crumbs.push({ name: registry.name, url: seo.canonical });

  schemas.push({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })),
  });

  if (registry.category) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: registry.name,
      url: seo.canonical,
      description: seo.description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
  }

  if (path.startsWith("/blog/")) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: registry.seo.title,
      description: seo.description,
      datePublished: registry.date,
      dateModified: registry.date,
      mainEntityOfPage: seo.canonical,
      author: { "@type": "Organization", name: seo.siteName },
      publisher: { "@type": "Organization", name: seo.siteName, logo: { "@type": "ImageObject", url: `${SITE_URL}/favicon.svg` } },
    });
  }

  return schemas;
}

// Flat list of head elements. Rendered to a string at build time and
// applied to the live DOM on client-side navigation.
export function buildHeadTags(seo) {
  const tags = [
    { tag: "meta", attrs: { name: "description", content: seo.description } },
    { tag: "meta", attrs: { name: "robots", content: seo.robots } },
    { tag: "link", attrs: { rel: "canonical", href: seo.canonical } },
    { tag: "meta", attrs: { property: "og:type", content: seo.ogType } },
    { tag: "meta", attrs: { property: "og:site_name", content: seo.siteName } },
    { tag: "meta", attrs: { property: "og:locale", content: "en_US" } },
    { tag: "meta", attrs: { property: "og:title", content: seo.ogTitle } },
    { tag: "meta", attrs: { property: "og:description", content: seo.ogDescription } },
    { tag: "meta", attrs: { property: "og:url", content: seo.canonical } },
    { tag: "meta", attrs: { property: "og:image", content: seo.ogImage } },
    { tag: "meta", attrs: { name: "twitter:card", content: seo.twitterCard } },
    { tag: "meta", attrs: { name: "twitter:title", content: seo.twitterTitle } },
    { tag: "meta", attrs: { name: "twitter:description", content: seo.twitterDescription } },
    { tag: "meta", attrs: { name: "twitter:image", content: seo.twitterImage } },
  ];
  if (seo.twitterSite) tags.push({ tag: "meta", attrs: { name: "twitter:site", content: seo.twitterSite } });
  for (const schema of buildSchemas(seo)) {
    tags.push({ tag: "script", attrs: { type: "application/ld+json" }, json: schema });
  }
  return tags;
}

const escAttr = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const safeJson = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");

export function headTagsToHtml(seo) {
  const lines = [`<title>${escAttr(seo.title)}</title>`];
  for (const t of buildHeadTags(seo)) {
    const attrs = Object.entries(t.attrs)
      .map(([k, v]) => `${k}="${escAttr(v)}"`)
      .join(" ");
    if (t.tag === "script") lines.push(`<script ${attrs} data-seo>${safeJson(t.json)}</script>`);
    else lines.push(`<${t.tag} ${attrs} data-seo />`);
  }
  return lines.join("\n    ");
}

// Browser: replace every [data-seo] element with the new set.
export function applyHeadTags(seo) {
  if (typeof document === "undefined") return;
  document.title = seo.title;
  document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
  for (const t of buildHeadTags(seo)) {
    const el = document.createElement(t.tag);
    for (const [k, v] of Object.entries(t.attrs)) el.setAttribute(k, v);
    el.setAttribute("data-seo", "");
    if (t.json) el.textContent = safeJson(t.json);
    document.head.appendChild(el);
  }
}
