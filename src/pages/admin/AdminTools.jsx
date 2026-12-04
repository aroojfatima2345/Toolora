import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { TOOLS, CATEGORIES } from "../../data/routes";
import { Notice } from "./adminShared";
import { dbError, toNull } from "./adminUtils";

// Manage how existing tools appear on the homepage (name, description,
// category, visibility). Routes and tool code are not editable here, so the
// admin panel can never break a tool. SEO title/description live in Page SEO.
function AdminTools() {
  const [rows, setRows] = useState({});
  const [categories, setCategories] = useState(CATEGORIES.map((c) => ({ id: c.id, title: c.title })));
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState("");

  useEffect(() => {
    Promise.all([supabase.from("tool_settings").select("*"), supabase.from("tool_categories").select("*").order("sort_order")]).then(
      ([tools, cats]) => {
        const err = tools.error || cats.error;
        if (err) return setNotice({ type: "error", text: dbError(err) });
        setRows(Object.fromEntries(tools.data.map((r) => [r.route, r])));
        if (cats.data.length) setCategories(cats.data);
      }
    );
  }, []);

  const value = (tool, key, fallback) => rows[tool.path]?.[key] ?? fallback;
  const update = (tool, key, v) =>
    setRows((r) => ({ ...r, [tool.path]: { ...(r[tool.path] || { route: tool.path }), [key]: v } }));

  const saveTool = async (tool) => {
    setNotice(null);
    setSaving(tool.path);
    const r = rows[tool.path] || {};
    const payload = {
      route: tool.path,
      name: toNull(r.name),
      description: toNull(r.description),
      category_id: r.category_id || null,
      visible: r.visible !== false,
      sort_order: Number(r.sort_order) || 0,
    };
    const { data, error } = await supabase.from("tool_settings").upsert(payload, { onConflict: "route" }).select().single();
    setSaving("");
    if (error) return setNotice({ type: "error", text: dbError(error) });
    setRows((rs) => ({ ...rs, [tool.path]: data }));
    setNotice({ type: "success", text: `${tool.name} saved.` });
  };

  const saveCategory = async (cat) => {
    setNotice(null);
    if (!cat.title.trim()) return setNotice({ type: "error", text: "Category title cannot be empty." });
    const { error } = await supabase.from("tool_categories").update({ title: cat.title.trim() }).eq("id", cat.id);
    setNotice(error ? { type: "error", text: dbError(error) } : { type: "success", text: `Category "${cat.title}" saved.` });
  };

  return (
    <>
      <h1 className="h3 fw-bold">Tools &amp; Categories</h1>
      <p className="small text-muted">
        Controls how tools appear in the homepage grid. Hiding a tool removes its card, but its page stays online so
        existing Google rankings and links keep working. Use Page SEO → noindex to remove a page from Google.
      </p>
      <Notice notice={notice} />

      <div className="tool-panel mb-4 p-0">
        <div className="table-responsive">
          <table className="table align-middle mb-0 small">
            <thead>
              <tr>
                <th>Tool</th>
                <th>Card name</th>
                <th>Card description</th>
                <th>Category</th>
                <th>Visible</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {TOOLS.map((tool) => (
                <tr key={tool.path}>
                  <td>
                    <div className="fw-semibold">{tool.icon} {tool.name}</div>
                    <code>{tool.path}</code>
                  </td>
                  <td>
                    <input className="form-control form-control-sm" aria-label={`${tool.name} card name`} value={value(tool, "name", "") || ""} placeholder={tool.name} onChange={(e) => update(tool, "name", e.target.value)} />
                  </td>
                  <td style={{ minWidth: 220 }}>
                    <input className="form-control form-control-sm" aria-label={`${tool.name} description`} value={value(tool, "description", "") || ""} placeholder={tool.cardDescription} onChange={(e) => update(tool, "description", e.target.value)} />
                  </td>
                  <td>
                    <select className="form-select form-select-sm" aria-label={`${tool.name} category`} value={value(tool, "category_id", tool.category) || tool.category} onChange={(e) => update(tool, "category_id", e.target.value)}>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input type="checkbox" className="form-check-input" aria-label={`${tool.name} visible`} checked={value(tool, "visible", true) !== false} onChange={(e) => update(tool, "visible", e.target.checked)} />
                  </td>
                  <td>
                    <button className="btn btn-sm btn-primary" disabled={saving === tool.path} onClick={() => saveTool(tool)}>
                      {saving === tool.path ? "…" : "Save"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="tool-panel" style={{ maxWidth: 560 }}>
        <h2 className="h5 fw-bold">Categories</h2>
        <p className="small text-muted">Rename the existing categories. New categories are not needed for the current tools.</p>
        {categories.map((cat, i) => (
          <div className="input-group input-group-sm mb-2" key={cat.id}>
            <span className="input-group-text" style={{ minWidth: 110 }}>{cat.id}</span>
            <input
              className="form-control"
              aria-label={`Category ${cat.id} title`}
              value={cat.title}
              onChange={(e) => setCategories((cs) => cs.map((c, j) => (j === i ? { ...c, title: e.target.value } : c)))}
            />
            <button className="btn btn-outline-primary" onClick={() => saveCategory(cat)}>Save</button>
          </div>
        ))}
      </div>
    </>
  );
}

export default AdminTools;
