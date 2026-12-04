import { safeJson } from "../lib/seo";

// Renders structured data safely. Using dangerouslySetInnerHTML (instead of a
// text child) keeps quotes unescaped in the prerendered HTML so the JSON stays valid.
function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(data) }} />;
}

export default JsonLd;
