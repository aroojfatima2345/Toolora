import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { resolveSeo, applyHeadTags } from "../lib/seo";
import { fetchGlobalSeo, fetchPageSeo, overridesEnabled } from "../lib/seoOverrides";

// Metadata for the current page.
//
// The correct tags are already in the static HTML that the build writes for
// every route (scripts/prerender.mjs), so crawlers see them without running
// JavaScript. On client-side navigation this component swaps the [data-seo]
// tags in <head> for the new page and applies any admin overrides.
//
// Usage: <SEO path="/bmi-calculator" />  (defaults come from src/data/routes.js)
// Optional: title, description, canonical, noIndex for pages outside the registry.
function SEO({ path, title, description, canonical, noIndex = false }) {
  const location = useLocation();
  const currentPath = path || location.pathname;
  const [overrides, setOverrides] = useState({ page: {}, global: {} });

  useEffect(() => {
    let active = true;
    if (overridesEnabled) {
      Promise.all([fetchPageSeo(currentPath), fetchGlobalSeo()]).then(([page, global]) => {
        if (active) setOverrides({ page, global });
      });
    }
    return () => {
      active = false;
    };
  }, [currentPath]);

  useEffect(() => {
    applyHeadTags(
      resolveSeo(currentPath, {
        explicit: { title, description, canonical, noIndex },
        page: overrides.page,
        global: overrides.global,
      })
    );
  }, [currentPath, title, description, canonical, noIndex, overrides]);

  return null;
}

export default SEO;
