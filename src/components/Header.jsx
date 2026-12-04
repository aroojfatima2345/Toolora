import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

// Global navigation shown on every public page (tool pages previously had none).
function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const close = () => setOpen(false);

  const goToSection = (id) => (event) => {
    close();
    if (location.pathname === "/") {
      event.preventDefault();
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", `/#${id}`);
    }
  };

  return (
    <nav className="navbar navbar-expand-lg bg-white border-bottom site-header" aria-label="Main navigation">
      <div className="container py-2">
        <Link className="navbar-brand fw-bold fs-3 text-decoration-none" to="/" onClick={close} aria-label="Toolora home">
          Tool<span>ora</span>
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          aria-controls="mainNav"
          aria-expanded={open}
          aria-label="Toggle navigation"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className={`collapse navbar-collapse${open ? " show" : ""}`} id="mainNav">
          <ul className="navbar-nav ms-auto align-items-lg-center gap-lg-3">
            <li className="nav-item">
              <NavLink className="nav-link" to="/" end onClick={close}>
                Home
              </NavLink>
            </li>
            <li className="nav-item">
              <a className="nav-link" href="/#tools" onClick={goToSection("tools")}>
                All Tools
              </a>
            </li>
            <li className="nav-item">
              <a className="nav-link" href="/#categories" onClick={goToSection("categories")}>
                Categories
              </a>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link" to="/blog" onClick={close}>
                Blog
              </NavLink>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}

export default Header;
