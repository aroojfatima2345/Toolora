import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";

import "bootstrap/dist/css/bootstrap.min.css";
import "./index.css";

const container = document.getElementById("root");

const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Public pages are prerendered at build time (scripts/prerender.mjs), so we
// hydrate the existing HTML. Admin pages ship an empty shell and render fresh.
// The 404 shell is served for every unknown URL, so it is always rendered fresh.
if (container.firstElementChild && !container.dataset.notFound) {
  hydrateRoot(container, app);
} else {
  container.textContent = "";
  createRoot(container).render(app);
}
