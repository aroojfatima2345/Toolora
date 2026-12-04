export function Notice({ notice }) {
  if (!notice) return null;
  return (
    <div className={`alert alert-${notice.type === "error" ? "danger" : "success"} small`} role={notice.type === "error" ? "alert" : "status"}>
      {notice.text}
    </div>
  );
}

export function Field({ id, label, hint, children, warn }) {
  return (
    <div className="mb-3">
      <label htmlFor={id} className="form-label fw-semibold small mb-1">{label}</label>
      {children}
      {(warn || hint) && <div className={`form-text ${warn ? "text-warning-emphasis" : ""}`}>{warn || hint}</div>}
    </div>
  );
}
