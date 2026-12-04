// Reads admin SEO overrides from Supabase with a plain fetch to the REST API
// (keeps @supabase/supabase-js out of the public bundle). Uses only the public
// anon/publishable key; RLS allows anonymous SELECT on these two tables only.

const URL_ = (import.meta.env?.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || "";

export const overridesEnabled = Boolean(URL_ && KEY);

let globalPromise = null;
const pageCache = new Map();

async function rest(query) {
  const res = await fetch(`${URL_}/rest/v1/${query}`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return res.json();
}

export function fetchGlobalSeo() {
  if (!overridesEnabled) return Promise.resolve({});
  if (!globalPromise) {
    globalPromise = rest("seo_global_settings?id=eq.1&select=*")
      .then((rows) => rows[0] || {})
      .catch(() => ({}));
  }
  return globalPromise;
}

export function fetchPageSeo(path) {
  if (!overridesEnabled) return Promise.resolve({});
  if (!pageCache.has(path)) {
    pageCache.set(
      path,
      rest(`page_seo?route=eq.${encodeURIComponent(path)}&select=*`)
        .then((rows) => rows[0] || {})
        .catch(() => ({}))
    );
  }
  return pageCache.get(path);
}

export function fetchToolSettings() {
  if (!overridesEnabled) return Promise.resolve([]);
  return rest("tool_settings?select=*").catch(() => []);
}

export function fetchCategories() {
  if (!overridesEnabled) return Promise.resolve([]);
  return rest("tool_categories?select=id,title,icon,sort_order&order=sort_order").catch(() => []);
}
