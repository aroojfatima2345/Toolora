import { Link } from "react-router-dom";
import SEO from "../../components/SEO";
import { BLOG_POSTS } from "../../data/routes";

function BlogIndex() {
  return (
    <main className="compressor-page">
      <SEO path="/blog" />
      <div className="container py-5">
        <header className="text-center mb-5">
          <div className="hero-badge mb-3">📚 Guides</div>
          <h1 className="fw-bold">Toolora Blog</h1>
          <p className="text-muted mx-auto" style={{ maxWidth: 640 }}>
            Short, practical guides on images, PDFs and everyday calculations.
          </p>
        </header>
        <div className="row g-4">
          {BLOG_POSTS.map((post) => (
            <div className="col-md-6 col-lg-4" key={post.path}>
              <Link to={post.path} className="tool-card text-decoration-none d-block h-100">
                <h2 className="h5">{post.seo.title}</h2>
                <p>{post.seo.description}</p>
                <span className="use-tool-btn">Read guide →</span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default BlogIndex;
