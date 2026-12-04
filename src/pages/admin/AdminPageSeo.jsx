import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { ALL_PAGES, TOOLS, BLOG_POSTS } from "../../data/routes";
import { absoluteUrl } from "../../data/site";
import { Field, Notice } from "./adminShared";
import { dbError, toNull, validateSeo } from "./adminUtils";

const FIELDS = [
  "seo_title",
  "meta_description",
  "primary_keyword",
  "secondary_keywords",
  "related_keywords",
  "canonical_url",
  "og_title",
  "og_description",
  "og_image",
  "twitter_title",
  "twitter_description",
  "twitter_image",
];

const pageType = (p) => (TOOLS.includes(p) ? "tool" : BLOG_POSTS.includes(p) ? "blog" : "page");
const listToText = (v) => (Array.isArray(v) ? v.join(", ") : v || "");
const textToList = (v) => {
  const list = String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
  return list.length ? list : null;
};

function emptyForm() {
  return { ...Object.fromEntries(FIELDS.map((f) => [f, ""])), robots_index: "default", robots_follow: "default" };
}

function rowToForm(row) {
  const form = emptyForm();
  if (!row) return form;
  for (const f of FIELDS) form[f] = f.endsWith("keywords") ? listToText(row[f]) : row[f] || "";
  form.robots_index = row.robots_index === null || row.robots_index === undefined ? "default" : String(row.robots_index);
  form.robots_follow = row.robots_follow === null || row.robots_follow === undefined ? "default" : String(row.robots_follow);
  return form;
}

function Editor({ page, row, onSaved }) {
  const [form, setForm] = useState(() => rowToForm(row));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const d = page.seo;

  const { errors, warnings } = validateSeo(form);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const tri = (v) => (v === "default" ? null : v === "true");

  const save = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (Object.keys(errors).length) return setNotice({ type: "error", text: Object.values(errors)[0] });
    setSaving(true);
    const payload = {
      route: page.path,
      page_name: page.name,
      page_type: pageType(page),
      ...Object.fromEntries(FIELDS.map((f) => [f, f.endsWith("keywords") ? textToList(form[f]) : toNull(form[f])])),
      robots_index: tri(form.robots_index),
      robots_follow: tri(form.robots_follow),
    };
    const { data, error } = await supabase.from("page_seo").upsert(payload, { onConflict: "route" }).select().single();
    setSaving(false);
    if (error) return setNotice({ type: "error", text: dbError(error) });
    setNotice({ type: "success", text: "Saved. Visitors see it on their next page load; redeploy to update the static HTML for Google." });
    onSaved(data);
  };

  const reset = async () => {
    if (!row) return setForm(emptyForm());
    if (!window.confirm(`Remove all overrides for ${page.path} and use the code defaults?`)) return;
    setSaving(true);
    const { error } = await supabase.from("page_seo").delete().eq("route", page.path);
    setSaving(false);
    if (error) return setNotice({ type: "error", text: dbError(error) });
    setForm(emptyForm());
    setNotice({ type: "success", text: "Overrides removed — this page now uses its code defaults." });
    onSaved(null);
  };

  const previewTitle = form.seo_title || d.title;
  const previewDesc = form.meta_description || d.description;

  return (
    <form onSubmit={save} noValidate>
      <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
        <div>
          <h2 className="h5 fw-bold mb-0">{page.name}</h2>
          <code className="small">{page.path}</code>
        </div>
        <a className="btn btn-sm btn-outline-secondary" href={page.path} target="_blank" rel="noreferrer">Open page</a>
      </div>
      <Notice notice={notice} />

      <div className="border rounded-3 p-3 mb-3 bg-white">
        <div className="small text-success">{absoluteUrl(page.path)}</div>
        <div className="fw-semibold" style={{ color: "#1a0dab" }}>{previewTitle}</div>
        <div className="small text-muted">{previewDesc}</div>
      </div>
      <p className="small text-muted">Leave a field empty to use the default shown as placeholder.</p>

      <Field id="p-title" label={`SEO title (${(form.seo_title || "").length})`} warn={warnings.seo_title}>
        <input id="p-title" className="form-control" value={form.seo_title} onChange={set("seo_title")} placeholder={d.title} />
      </Field>
      <Field id="p-desc" label={`Meta description (${(form.meta_description || "").length})`} warn={warnings.meta_description}>
        <textarea id="p-desc" rows={3} className="form-control" value={form.meta_description} onChange={set("meta_description")} placeholder={d.description} />
      </Field>
      <div className="row">
        <div className="col-md-4">
          <Field id="p-pk" label="Primary keyword">
            <input id="p-pk" className="form-control" value={form.primary_keyword} onChange={set("primary_keyword")} placeholder={d.primaryKeyword} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field id="p-sk" label="Secondary keywords" hint="Comma separated">
            <input id="p-sk" className="form-control" value={form.secondary_keywords} onChange={set("secondary_keywords")} placeholder={(d.secondaryKeywords || []).join(", ")} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field id="p-rk" label="Related keywords" hint="Comma separated, for planning">
            <input id="p-rk" className="form-control" value={form.related_keywords} onChange={set("related_keywords")} />
          </Field>
        </div>
      </div>
      <Field id="p-can" label="Canonical URL" hint="Leave empty for the page's own URL (recommended)." warn={errors.canonical_url}>
        <input id="p-can" className="form-control" value={form.canonical_url} onChange={set("canonical_url")} placeholder={absoluteUrl(page.path)} />
      </Field>
      <div className="row">
        <div className="col-md-6">
          <Field id="p-ri" label="Robots: index">
            <select id="p-ri" className="form-select" value={form.robots_index} onChange={set("robots_index")}>
              <option value="default">Default (index)</option>
              <option value="true">index</option>
              <option value="false">noindex</option>
            </select>
          </Field>
        </div>
        <div className="col-md-6">
          <Field id="p-rf" label="Robots: follow">
            <select id="p-rf" className="form-select" value={form.robots_follow} onChange={set("robots_follow")}>
              <option value="default">Default (follow)</option>
              <option value="true">follow</option>
              <option value="false">nofollow</option>
            </select>
          </Field>
        </div>
      </div>
      {form.robots_index === "false" && <div className="alert alert-warning small">This page will be removed from the sitemap and Google will drop it from results.</div>}

      <details className="mb-3">
        <summary className="fw-semibold small mb-2">Open Graph &amp; Twitter</summary>
        <Field id="p-ogt" label="OG title"><input id="p-ogt" className="form-control" value={form.og_title} onChange={set("og_title")} placeholder={previewTitle} /></Field>
        <Field id="p-ogd" label="OG description"><textarea id="p-ogd" rows={2} className="form-control" value={form.og_description} onChange={set("og_description")} placeholder={previewDesc} /></Field>
        <Field id="p-ogi" label="OG image URL" warn={errors.og_image}><input id="p-ogi" className="form-control" value={form.og_image} onChange={set("og_image")} placeholder="Global default image" /></Field>
        <Field id="p-twt" label="Twitter title"><input id="p-twt" className="form-control" value={form.twitter_title} onChange={set("twitter_title")} placeholder="Same as OG title" /></Field>
        <Field id="p-twd" label="Twitter description"><textarea id="p-twd" rows={2} className="form-control" value={form.twitter_description} onChange={set("twitter_description")} placeholder="Same as OG description" /></Field>
        <Field id="p-twi" label="Twitter image URL" warn={errors.twitter_image}><input id="p-twi" className="form-control" value={form.twitter_image} onChange={set("twitter_image")} placeholder="Same as OG image" /></Field>
      </details>

      <div className="d-flex gap-2">
        <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save page SEO"}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={reset} disabled={saving}>Reset to defaults</button>
      </div>
    </form>
  );
}

function AdminPageSeo() {
  const [rows, setRows] = useState(new Map());
  const [selected, setSelected] = useState(ALL_PAGES[0].path);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("page_seo").select("*").then(({ data, error: err }) => {
      if (err) setError(dbError(err));
      else setRows(new Map(data.map((r) => [r.route, r])));
    });
  }, []);

  const pages = useMemo(
    () => ALL_PAGES.filter((p) => `${p.name} ${p.path}`.toLowerCase().includes(filter.toLowerCase())),
    [filter]
  );
  const page = ALL_PAGES.find((p) => p.path === selected);

  return (
    <>
      <h1 className="h3 fw-bold">Page SEO</h1>
      {error && <div className="alert alert-danger small">{error}</div>}
      <div className="row g-3">
        <div className="col-lg-4">
          <div className="tool-panel p-2">
            <input className="form-control form-control-sm mb-2" placeholder="Filter pages…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter pages" />
            <div className="list-group list-group-flush" style={{ maxHeight: 560, overflowY: "auto" }}>
              {pages.map((p) => (
                <button
                  key={p.path}
                  type="button"
                  className={`list-group-item list-group-item-action d-flex justify-content-between align-items-center small ${p.path === selected ? "active" : ""}`}
                  onClick={() => setSelected(p.path)}
                >
                  <span>{p.name} <span className="opacity-75">{p.path}</span></span>
                  {rows.has(p.path) && <span className="badge bg-warning text-dark">edited</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="col-lg-8">
          <div className="tool-panel">
            {page && (
              <Editor
                key={`${page.path}-${rows.get(page.path)?.updated_at || "none"}`}
                page={page}
                row={rows.get(page.path)}
                onSaved={(row) =>
                  setRows((m) => {
                    const next = new Map(m);
                    if (row) next.set(page.path, row);
                    else next.delete(page.path);
                    return next;
                  })
                }
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default AdminPageSeo;
