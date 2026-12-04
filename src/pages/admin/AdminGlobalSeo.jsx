import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { DEFAULT_SEO, SITE_NAME, SITE_URL } from "../../data/site";
import { Field, Notice } from "./adminShared";
import { dbError, isValidUrl, toNull } from "./adminUtils";

const EMPTY = {
  site_name: "",
  default_title: "",
  default_description: "",
  default_og_image: "",
  twitter_handle: "",
  default_robots_index: true,
  default_robots_follow: true,
};

function AdminGlobalSeo() {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    supabase
      .from("seo_global_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setNotice({ type: "error", text: dbError(error) });
        if (data) setForm({ ...EMPTY, ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v ?? EMPTY[k] ?? ""])) });
        setLoading(false);
      });
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (form.default_og_image && !isValidUrl(form.default_og_image)) {
      return setNotice({ type: "error", text: "Default OG image must be a full https:// URL." });
    }
    if (form.twitter_handle && !/^@?\w{1,15}$/.test(form.twitter_handle)) {
      return setNotice({ type: "error", text: "Twitter/X handle should look like @toolora." });
    }
    setSaving(true);
    const payload = {
      id: 1,
      site_name: toNull(form.site_name),
      default_title: toNull(form.default_title),
      default_description: toNull(form.default_description),
      default_og_image: toNull(form.default_og_image),
      twitter_handle: form.twitter_handle ? `@${form.twitter_handle.replace(/^@/, "")}` : null,
      default_robots_index: form.default_robots_index,
      default_robots_follow: form.default_robots_follow,
    };
    const { error } = await supabase.from("seo_global_settings").upsert(payload).select().single();
    setSaving(false);
    setNotice(error ? { type: "error", text: dbError(error) } : { type: "success", text: "Global SEO settings saved." });
  };

  if (loading) return <p className="text-muted">Loading…</p>;

  return (
    <form onSubmit={save} className="tool-panel" style={{ maxWidth: 760 }} noValidate>
      <h1 className="h4 fw-bold">Global SEO settings</h1>
      <p className="small text-muted">
        Fallbacks used only when a page has no value of its own. They never overwrite page-specific titles or
        descriptions. Canonical URLs are always built on {SITE_URL}.
      </p>
      <Notice notice={notice} />
      <Field id="g-name" label="Website name" hint={`Default: ${SITE_NAME}`}>
        <input id="g-name" className="form-control" value={form.site_name} onChange={set("site_name")} placeholder={SITE_NAME} />
      </Field>
      <Field id="g-title" label="Fallback title" hint="Used for pages that have no title of their own.">
        <input id="g-title" className="form-control" value={form.default_title} onChange={set("default_title")} placeholder={DEFAULT_SEO.title} />
      </Field>
      <Field id="g-desc" label="Fallback meta description">
        <textarea id="g-desc" rows={3} className="form-control" value={form.default_description} onChange={set("default_description")} placeholder={DEFAULT_SEO.description} />
      </Field>
      <Field id="g-og" label="Default social share image (1200×630)">
        <input id="g-og" className="form-control" value={form.default_og_image} onChange={set("default_og_image")} placeholder={DEFAULT_SEO.ogImage} />
      </Field>
      <Field id="g-tw" label="Twitter / X handle">
        <input id="g-tw" className="form-control" value={form.twitter_handle} onChange={set("twitter_handle")} placeholder="@toolora" />
      </Field>
      <div className="form-check mb-2">
        <input id="g-index" type="checkbox" className="form-check-input" checked={form.default_robots_index} onChange={set("default_robots_index")} />
        <label htmlFor="g-index" className="form-check-label">Allow indexing by default</label>
      </div>
      <div className="form-check mb-4">
        <input id="g-follow" type="checkbox" className="form-check-input" checked={form.default_robots_follow} onChange={set("default_robots_follow")} />
        <label htmlFor="g-follow" className="form-check-label">Allow following links by default</label>
      </div>
      {!form.default_robots_index && (
        <div className="alert alert-warning small">Warning: this asks Google not to index every page that has no explicit setting.</div>
      )}
      <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
    </form>
  );
}

export default AdminGlobalSeo;
