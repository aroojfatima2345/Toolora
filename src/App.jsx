import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Routes, Route, Link, Outlet, useLocation } from "react-router-dom";

import SEO from "./components/SEO";
import Header from "./components/Header";
import Footer from "./components/Footer";
import RelatedTools from "./components/RelatedTools";
import ErrorBoundary from "./components/ErrorBoundary";
import { TOOLS, CATEGORIES, categoryTitle } from "./data/routes";
import { fetchToolSettings, fetchCategories } from "./lib/seoOverrides";

// ======================================================
// PAGES (code-split: each tool loads only when visited)
// ======================================================

const ImageCompressor = lazy(() => import("./pages/ImageCompressor"));
const ImageResizer = lazy(() => import("./pages/ImageResizer"));
const BackgroundRemover = lazy(() => import("./pages/BackgroundRemover"));
const WatermarkRemover = lazy(() => import("./pages/WatermarkRemover"));
const JpgToPng = lazy(() => import("./pages/JpgToPng"));
const PngToJpg = lazy(() => import("./pages/PngToJpg"));
const WordCounter = lazy(() => import("./pages/WordCounter"));
const PDFCompressor = lazy(() => import("./pages/PdfCompressor"));
const QRCodeGenerator = lazy(() => import("./pages/QRCodeGenerator"));
const JpgToPdf = lazy(() => import("./pages/JpgToPdf"));
const PdfToJpg = lazy(() => import("./pages/PdfToJpg"));
const PercentageCalculator = lazy(() => import("./pages/PercentageCalculator"));
const AgeCalculator = lazy(() => import("./pages/AgeCalculator"));
const BMICalculator = lazy(() => import("./pages/BMICalculator"));
const YoutubeTranscript = lazy(() => import("./pages/YoutubeTranscript"));

const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Disclaimer = lazy(() => import("./pages/Disclaimer"));
const BlogIndex = lazy(() => import("./pages/blog/BlogIndex"));
const BlogPost = lazy(() => import("./pages/blog/BlogPost"));

// Admin is never prerendered and never part of the public bundle.
const AdminApp = lazy(() => import("./pages/admin/AdminApp"));

// ======================================================
// HOME PAGE
// ======================================================

function Home() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [toolSettings, setToolSettings] = useState([]);
  const [categoryRows, setCategoryRows] = useState([]);
  const location = useLocation();

  // Admin tool settings (visibility / name / description) from Supabase.
  useEffect(() => {
    let active = true;
    fetchToolSettings().then((rows) => active && setToolSettings(rows));
    fetchCategories().then((rows) => active && setCategoryRows(rows));
    return () => {
      active = false;
    };
  }, []);

  // Support /#tools and /#categories links from the global header.
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.slice(1);
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  }, [location.hash]);

  const tools = useMemo(() => {
    const settings = new Map(toolSettings.map((row) => [row.route, row]));
    // Every tool gets a card on the homepage.
    return TOOLS.map((tool) => {
      const row = settings.get(tool.path);
      return {
        ...tool,
        title: row?.name || tool.name,
        description: row?.description || tool.cardDescription,
        category: row?.category_id || tool.category,
        visible: row ? row.visible !== false : true,
      };
    }).filter((tool) => tool.visible);
  }, [toolSettings]);

  // Category titles can be renamed in the admin panel.
  const categories = CATEGORIES.map((c) => ({
    ...c,
    title: categoryRows.find((r) => r.id === c.id)?.title || c.title,
  }));
  const catTitle = (id) => categories.find((c) => c.id === id)?.title || categoryTitle(id);

  const searchTerm = search.toLowerCase().trim();

  const filteredTools = tools.filter((tool) => {
    const matchesSearch =
      tool.title.toLowerCase().includes(searchTerm) ||
      tool.description.toLowerCase().includes(searchTerm) ||
      catTitle(tool.category).toLowerCase().includes(searchTerm);
    const matchesCategory = selectedCategory === "All" || tool.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("All");
  };

  const handleCategoryClick = (categoryId) => {
    setSelectedCategory(categoryId);
    setSearch("");
    setTimeout(() => document.getElementById("tools")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  return (
    <>
      <SEO path="/" />

      {/* HERO */}
      <section className="hero-section">
        <div className="container text-center">
          <div className="hero-badge mb-3">✨ Simple. Fast. Free.</div>

          <h1 className="hero-title">
            Free Online Tools
            <br />
            <span>Made Simple</span>
          </h1>

          <p className="hero-text">
            Compress, convert, calculate and generate with free online tools that run in your browser — no sign-up, no
            installs.
          </p>

          <div className="search-box mx-auto">
            <span aria-hidden="true">🔍</span>
            <input
              type="text"
              placeholder="Search for a tool..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search Toolora tools"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear tool search">
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      {/* TOOLS */}
      <section className="py-5" id="tools" aria-labelledby="tools-heading">
        <div className="container">
          <div className="section-heading">
            <div>
              <h2 id="tools-heading">
                {selectedCategory !== "All" ? catTitle(selectedCategory) : search ? "Search Results" : "Popular Tools"}
              </h2>
              <p>
                {selectedCategory !== "All" || search
                  ? `${filteredTools.length} tool${filteredTools.length !== 1 ? "s" : ""} found`
                  : "Useful tools you can use for free."}
              </p>
            </div>

            {(search || selectedCategory !== "All") && (
              <button type="button" className="btn btn-outline-primary" onClick={clearFilters}>
                View All Tools
              </button>
            )}
          </div>

          {filteredTools.length > 0 ? (
            <div className="row g-4">
              {/* {filteredTools.map((tool) => (
                <div className="col-md-6 col-lg-4" key={tool.path}>
                  <Link to={tool.path} className="tool-card text-decoration-none d-block">
                    <div className="tool-icon" aria-hidden="true">
                      {tool.icon}
                    </div>
                    <h3>{tool.title}</h3>
                    <p>{tool.description}</p>
                    <span className="use-tool-btn">Use Tool →</span>
                  </Link>
                </div>
              ))} */}


              {filteredTools.map((tool) => {
                const isComingSoon = [
                  "/youtube-transcript-generator",
                  "/watermark-remover",
                ].includes(tool.path);

                const cardContent = (
                  <>
                    <div className="tool-icon" aria-hidden="true">
                      {tool.icon}
                    </div>
                    <h3>{tool.title}</h3>
                    <p>{tool.description}</p>

                    {isComingSoon ? (
                      <span className="badge bg-warning text-dark px-3 py-2">
                        Coming Soon
                      </span>
                    ) : (
                      <span className="use-tool-btn">Use Tool →</span>
                    )}
                  </>
                );

                return (
                  <div className="col-md-6 col-lg-4" key={tool.path}>
                    {isComingSoon ? (
                      <div className="tool-card d-block h-100" aria-disabled="true">
                        {cardContent}
                      </div>
                    ) : (
                      <Link
                        to={tool.path}
                        className="tool-card text-decoration-none d-block"
                      >
                        {cardContent}
                      </Link>
                    )}
                  </div>
                );
              })}

            </div>
          ) : (
            <div className="text-center py-5">
              <div style={{ fontSize: "50px", marginBottom: "15px" }} aria-hidden="true">
                🔍
              </div>
              <h3>No tools found</h3>
              <p className="text-muted">We couldn&apos;t find any tools matching your search.</p>
              <button type="button" className="btn btn-primary px-4" onClick={clearFilters}>
                View All Tools
              </button>
            </div>
          )}
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="categories-section py-5" id="categories" aria-labelledby="categories-heading">
        <div className="container">
          <div className="text-center mb-5">
            <h2 id="categories-heading">Explore Categories</h2>
            <p>Find the right tool for your task.</p>
          </div>

          <div className="row g-4">
            {categories.map((category) => (
              <div className="col-6 col-md-4 col-lg-2" key={category.id}>
                <button
                  type="button"
                  className={`category-card w-100 border-0 ${selectedCategory === category.id ? "active" : ""}`}
                  onClick={() => handleCategoryClick(category.id)}
                >
                  <div aria-hidden="true">{category.icon}</div>
                  <h3 className="h5">{category.title}</h3>
                  <small>{tools.filter((tool) => tool.category === category.id).length} Tools</small>
                </button>
              </div>
            ))}
          </div>

          {selectedCategory !== "All" && (
            <div className="text-center mt-4">
              <button type="button" className="btn btn-outline-primary" onClick={clearFilters}>
                Show All Categories
              </button>
            </div>
          )}
        </div>
      </section>

      {/* SHORT INTRO (helps the homepage rank for "free online tools") */}
      <section className="py-5">
        <div className="container" style={{ maxWidth: 860 }}>
          <h2 className="h3 fw-bold">Free online tools that respect your privacy</h2>
          <p>
            Toolora brings everyday file and number tools together in one place. Image, PDF and text tools run directly
            in your web browser, so your files are processed on your own device instead of being uploaded to a server.
            There is nothing to install and no account to create.
          </p>
          <p className="mb-0">
            New here? Start with the <Link to="/image-compressor">image compressor</Link>, the{" "}
            <Link to="/youtube-transcript-generator">YouTube transcript generator</Link> or the{" "}
            <Link to="/percentage-calculator">percentage calculator</Link>, or read our <Link to="/blog">guides</Link>.
          </p>
        </div>
      </section>
    </>
  );
}

// ======================================================
// 404 PAGE (served by Vercel with a real 404 status)
// ======================================================

function NotFound() {
  return (
    <>
      <SEO
        path="/404"
        title="Page Not Found | Toolora"
        description="This page could not be found on Toolora."
        noIndex
      />
      <main className="container py-5 text-center">
        <h1 className="fw-bold">404</h1>
        <h2>Page Not Found</h2>
        <p className="text-muted">The page you are looking for does not exist.</p>
        <Link to="/" className="btn btn-primary px-4">
          Back to Home
        </Link>
      </main>
    </>
  );
}

// ======================================================
// LAYOUT
// ======================================================

function PageFallback() {
  return (
    <div className="container py-5 text-center text-muted" role="status">
      Loading…
    </div>
  );
}

function PublicLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <Header />
      <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
      <RelatedTools path={pathname} />
      <Footer />
    </>
  );
}

// ======================================================
// ROUTES (router is provided by main.jsx / entry-server.jsx)
// ======================================================

function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />

        <Route path="/image-compressor" element={<ImageCompressor />} />
        <Route path="/image-resizer" element={<ImageResizer />} />
        <Route path="/background-remover" element={<BackgroundRemover />} />
        <Route path="/watermark-remover" element={<WatermarkRemover />} />

        <Route path="/jpg-to-png" element={<JpgToPng />} />
        <Route path="/png-to-jpg" element={<PngToJpg />} />
        <Route path="/jpg-to-pdf" element={<JpgToPdf />} />
        <Route path="/pdf-to-jpg" element={<PdfToJpg />} />
        <Route path="/pdf-compressor" element={<PDFCompressor />} />

        <Route path="/word-counter" element={<WordCounter />} />
        <Route path="/youtube-transcript-generator" element={<YoutubeTranscript />} />
        <Route path="/qr-code-generator" element={<QRCodeGenerator />} />

        <Route path="/percentage-calculator" element={<PercentageCalculator />} />
        <Route path="/age-calculator" element={<AgeCalculator />} />
        <Route path="/bmi-calculator" element={<BMICalculator />} />

        <Route path="/blog" element={<BlogIndex />} />
        <Route path="/blog/:slug" element={<BlogPost />} />

        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/disclaimer" element={<Disclaimer />} />

        <Route path="*" element={<NotFound />} />
      </Route>

      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<PageFallback />}>
            <AdminApp />
          </Suspense>
        }
      />
    </Routes>
  );
}

export default App;
