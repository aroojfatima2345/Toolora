// Single source of truth for the canonical domain.
// Google Search Console property: https://www.toolora.click/
// Every canonical, og:url, sitemap <loc> and robots Sitemap line is built from this.
export const SITE_URL = "https://www.toolora.click";
export const SITE_NAME = "Toolora";
export const SITE_TAGLINE = "Simple. Fast. Free.";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
export const THEME_COLOR = "#6c5ce7";

export const DEFAULT_SEO = {
  title: "Free Online Tools for Images, PDFs & Calculators | Toolora",
  description:
    "Free online tools that work in your browser: compress and resize images, convert JPG, PNG and PDF, count words, make QR codes and run everyday calculators.",
  robotsIndex: true,
  robotsFollow: true,
  ogImage: DEFAULT_OG_IMAGE,
  twitterCard: "summary_large_image",
};

export function absoluteUrl(path = "/") {
  if (/^https?:\/\//.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? `${SITE_URL}/` : `${SITE_URL}${clean.replace(/\/+$/, "")}`;
}
