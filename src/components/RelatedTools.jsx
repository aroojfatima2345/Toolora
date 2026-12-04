import { Link } from "react-router-dom";
import { findPage, TOOLS, BLOG_POSTS } from "../data/routes";

// Internal links shown under every tool and blog post, driven by `related`
// in src/data/routes.js, plus the matching guide for a tool when one exists.
function RelatedTools({ path }) {
  const page = findPage(path);
  if (!page?.related?.length) return null;

  const items = page.related
    .map((p) => findPage(p))
    .filter(Boolean);

  const guides = TOOLS.includes(page) ? BLOG_POSTS.filter((post) => post.related?.[0] === path) : [];

  if (!items.length && !guides.length) return null;

  return (
    <section className="related-tools container pb-5" aria-labelledby="related-heading">
      <h2 id="related-heading" className="h4 fw-bold mb-3">
        {page.category ? "Related tools" : "Try these tools"}
      </h2>
      <div className="row g-3">
        {items.map((item) => (
          <div className="col-6 col-md-4 col-lg-3" key={item.path}>
            <Link to={item.path} className="related-card">
              <span aria-hidden="true">{item.icon || "🔧"}</span>
              <strong>{item.name}</strong>
              {item.cardDescription && <small>{item.cardDescription}</small>}
            </Link>
          </div>
        ))}
      </div>
      {guides.length > 0 && (
        <p className="mt-4 mb-0">
          Guide:{" "}
          {guides.map((g, i) => (
            <span key={g.path}>
              {i > 0 && " · "}
              <Link to={g.path}>{g.name}</Link>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

export default RelatedTools;
