import { Link, useParams } from "react-router-dom";
import SEO from "../../components/SEO";
import { findPage } from "../../data/routes";
import { BLOG_CONTENT } from "../../content/blogPosts";

function BlogPost() {
  const { slug } = useParams();
  const post = findPage(`/blog/${slug}`);
  const body = BLOG_CONTENT[slug];

  if (!post || !body) {
    return (
      <main className="container py-5 text-center">
        <SEO path={`/blog/${slug}`} title="Article Not Found | Toolora" description="This article does not exist." noIndex />
        <h1 className="fw-bold">Article not found</h1>
        <Link to="/blog" className="btn btn-primary mt-3">
          Back to the blog
        </Link>
      </main>
    );
  }

  const date = new Date(`${post.date}T00:00:00Z`);

  return (
    <main className="compressor-page">
      <SEO path={post.path} />
      <div className="container py-5">
        <article className="article-body">
          <nav aria-label="Breadcrumb" className="small mb-3">
            <Link to="/">Home</Link> / <Link to="/blog">Blog</Link>
          </nav>
          <h1 className="fw-bold mb-2">{post.seo.title}</h1>
          <p className="text-muted small mb-4">
            Updated{" "}
            <time dateTime={post.date}>
              {date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}
            </time>
          </p>
          {body}
        </article>
      </div>
    </main>
  );
}

export default BlogPost;
