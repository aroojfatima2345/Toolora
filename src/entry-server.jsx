// Build-time renderer used only by scripts/prerender.mjs (never shipped to browsers).
import { StrictMode } from "react";
import { prerenderToNodeStream } from "react-dom/static";
import { StaticRouter } from "react-router-dom";

import App from "./App";

export { ALL_PAGES, TOOLS, BLOG_POSTS, STATIC_PAGES, isToolAvailable } from "./data/routes";
export { resolveSeo, headTagsToHtml } from "./lib/seo";
export { SITE_URL } from "./data/site";

export async function render(url) {
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>
  );
  const chunks = [];
  for await (const chunk of prelude) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}
