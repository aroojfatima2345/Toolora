import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import { useAdminAuth } from "./AdminAuth";
import { ALL_PAGES, TOOLS, BLOG_POSTS, CATEGORIES, isToolAvailable } from "../../data/routes";
import { SITE_URL } from "../../data/site";
import { dbError } from "./adminUtils";

function Stat({ label, value, note }) {
  return (
    <div className="col-6 col-lg-3">
      <div className="tool-panel h-100">
        <div className="small text-muted">{label}</div>
        <div className="fs-3 fw-bold">{value}</div>
        {note && <div className="small text-muted">{note}</div>}
      </div>
    </div>
  );
}

function AdminDashboard() {
  const { profile, session } = useAdminAuth();
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("page_seo").select("route", { count: "exact", head: true }),
      supabase.from("seo_global_settings").select("id").eq("id", 1).maybeSingle(),
    ]).then(([pages, global]) => {
      if (!active) return;
      const err = pages.error || global.error;
      if (err) setError(dbError(err));
      setCounts({ overrides: pages.count ?? 0, global: Boolean(global.data) });
    });
    return () => {
      active = false;
    };
  }, []);

  const liveTools = TOOLS.filter((t) => isToolAvailable(t));

  return (
    <>
      <h1 className="h3 fw-bold mb-1">Dashboard</h1>
      <p className="text-muted">Welcome, {profile?.full_name || session.user.email}.</p>
      {error && <div className="alert alert-danger small">{error}</div>}

      <div className="row g-3 mb-4">
        <Stat label="Tools" value={TOOLS.length} note={`${liveTools.length} live in this build`} />
        <Stat label="Pages in sitemap" value={ALL_PAGES.length - (TOOLS.length - liveTools.length)} note={`${BLOG_POSTS.length} blog posts`} />
        <Stat label="Categories" value={CATEGORIES.length} />
        <Stat label="Pages with SEO overrides" value={counts ? counts.overrides : "…"} note={counts && !counts.global ? "Global settings row missing" : ""} />
      </div>

      <div className="row g-3">
        <div className="col-lg-6">
          <div className="tool-panel h-100">
            <h2 className="h5 fw-bold">Indexing</h2>
            <p className="small text-muted">
              Indexing data (indexed pages, impressions, clicks) lives in Google Search Console and is not shown here,
              so these numbers are never estimated.
            </p>
            <ul className="small mb-0">
              <li><a href={`${SITE_URL}/sitemap.xml`} target="_blank" rel="noreferrer">View live sitemap.xml</a></li>
              <li><a href={`${SITE_URL}/robots.txt`} target="_blank" rel="noreferrer">View robots.txt</a></li>
              <li><a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Open Google Search Console</a></li>
            </ul>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="tool-panel h-100">
            <h2 className="h5 fw-bold">How SEO changes go live</h2>
            <ol className="small mb-0">
              <li>Edit settings in <Link to="/admin/pages">Page SEO</Link> or <Link to="/admin/seo">Global SEO</Link>.</li>
              <li>Changes appear for visitors on their next page load.</li>
              <li>
                Google reads the static HTML written at build time, so <strong>redeploy</strong> on Vercel (or use the
                Supabase → Vercel deploy hook in the README) to bake changes into that HTML.
              </li>
            </ol>
          </div>
        </div>
      </div>

      <div className="tool-panel mt-3">
        <h2 className="h5 fw-bold">Account</h2>
        <p className="small mb-0">
          {session.user.email} · role <strong>{profile.role}</strong> · status <strong>{profile.status}</strong>. Roles
          can only be changed by a super admin in the database — never from this UI.
        </p>
      </div>
    </>
  );
}

export default AdminDashboard;
