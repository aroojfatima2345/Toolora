import { useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AdminAuthProvider, useAdminAuth } from "./AdminAuth";
import AdminDashboard from "./AdminDashboard";
import AdminGlobalSeo from "./AdminGlobalSeo";
import AdminPageSeo from "./AdminPageSeo";
import AdminTools from "./AdminTools";

function useNoIndex() {
  useEffect(() => {
    document.title = "Toolora Admin";
    let meta = document.querySelector('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    meta.content = "noindex, nofollow";
  }, []);
}

function Login() {
  const { signIn, session, isAdmin, error: configError } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (session && isAdmin) return <Navigate to={location.state?.from || "/admin"} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError("Enter your email and password.");
    setBusy(true);
    setError("");
    const message = await signIn(email.trim(), password);
    setBusy(false);
    if (message) setError(message);
    else navigate(location.state?.from || "/admin", { replace: true });
  };

  return (
    <div className="admin-shell d-flex align-items-center justify-content-center p-3">
      <form className="tool-panel w-100" style={{ maxWidth: 420 }} onSubmit={submit} noValidate>
        <h1 className="h3 fw-bold mb-1">
          Tool<span style={{ color: "#6c5ce7" }}>ora</span> Admin
        </h1>
        <p className="text-muted small mb-4">Sign in with your administrator account.</p>
        {configError && <div className="alert alert-danger small">{configError}</div>}
        {error && <div className="alert alert-danger small" role="alert">{error}</div>}
        <div className="mb-3">
          <label htmlFor="adminEmail" className="form-label">Email</label>
          <input id="adminEmail" type="email" className="form-control" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="mb-4">
          <label htmlFor="adminPassword" className="form-label">Password</label>
          <input id="adminPassword" type="password" className="form-control" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn btn-primary w-100" disabled={busy || Boolean(configError)}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

function Protected({ children }) {
  const { loading, session, profile, isAdmin, active, signOut, error } = useAdminAuth();
  const location = useLocation();

  if (loading) return <div className="admin-shell p-5 text-center text-muted">Checking your session…</div>;
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin) {
    return (
      <div className="admin-shell d-flex align-items-center justify-content-center p-3">
        <div className="tool-panel text-center" style={{ maxWidth: 460 }}>
          <h1 className="h4 fw-bold">Access denied</h1>
          <p className="text-muted">
            {error ||
              (!profile
                ? "No admin profile exists for this account."
                : !active
                  ? "This admin account is not active."
                  : "This account does not have an admin role.")}
          </p>
          <button className="btn btn-outline-primary" onClick={signOut}>Sign out</button>
        </div>
      </div>
    );
  }
  return children;
}

function Shell({ children }) {
  const { profile, signOut } = useAdminAuth();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }) => `nav-link${isActive ? " active fw-semibold" : ""}`;
  return (
    <div className="admin-shell">
      <nav className="navbar navbar-expand-md bg-white border-bottom">
        <div className="container">
          <span className="navbar-brand fw-bold">Tool<span style={{ color: "#6c5ce7" }}>ora</span> Admin</span>
          <button className="navbar-toggler" type="button" aria-label="Toggle admin menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <span className="navbar-toggler-icon" />
          </button>
          <div className={`collapse navbar-collapse${open ? " show" : ""}`}>
            <ul className="navbar-nav me-auto" onClick={() => setOpen(false)}>
              <li className="nav-item"><NavLink end to="/admin" className={link}>Dashboard</NavLink></li>
              <li className="nav-item"><NavLink to="/admin/seo" className={link}>Global SEO</NavLink></li>
              <li className="nav-item"><NavLink to="/admin/pages" className={link}>Page SEO</NavLink></li>
              <li className="nav-item"><NavLink to="/admin/tools" className={link}>Tools &amp; Categories</NavLink></li>
            </ul>
            <div className="d-flex align-items-center gap-2 small">
              <span className="text-muted">{profile?.full_name} · {profile?.role}</span>
              <a className="btn btn-sm btn-outline-secondary" href="/" target="_blank" rel="noreferrer">View site</a>
              <button className="btn btn-sm btn-outline-danger" onClick={signOut}>Log out</button>
            </div>
          </div>
        </div>
      </nav>
      <div className="container py-4">{children}</div>
    </div>
  );
}

function AdminApp() {
  useNoIndex();
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route
          path="*"
          element={
            <Protected>
              <Shell>
                <Routes>
                  <Route index element={<AdminDashboard />} />
                  <Route path="seo" element={<AdminGlobalSeo />} />
                  <Route path="pages" element={<AdminPageSeo />} />
                  <Route path="tools" element={<AdminTools />} />
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                </Routes>
              </Shell>
            </Protected>
          }
        />
      </Routes>
    </AdminAuthProvider>
  );
}

export default AdminApp;
