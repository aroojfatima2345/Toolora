import { Link } from "react-router-dom";
import { TOOLS, CATEGORIES } from "../data/routes";

const byCategory = (ids) => TOOLS.filter((t) => ids.includes(t.category));

function FooterColumn({ title, items }) {
  return (
    <div className="col-6 col-md-3 col-lg-2">
      <h3>{title}</h3>
      <ul className="list-unstyled footer-links">
        {items.map((item) => (
          <li key={item.path}>
            <Link to={item.path}>{item.name}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="row g-4 text-center text-md-start">
          <div className="col-md-12 col-lg-4">
            <h2>Toolora</h2>
            <p>
              Free, simple and private online tools for everyday tasks. Most tools run entirely in your browser, so
              your files never leave your device.
            </p>
          </div>

          <FooterColumn title="Image Tools" items={byCategory(["image", "converters"])} />
          <FooterColumn title="PDF & Text" items={byCategory(["pdf", "text", "developer"])} />
          <FooterColumn title="Calculators" items={byCategory(["calculators"])} />

          <div className="col-6 col-md-3 col-lg-2">
            <h3>Company</h3>
            <ul className="list-unstyled footer-links">
              <li><Link to="/blog">Blog</Link></li>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/contact">Contact</Link></li>
              <li><Link to="/privacy-policy">Privacy Policy</Link></li>
              <li><Link to="/disclaimer">Disclaimer</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-top mt-4 pt-4">
          <div className="row align-items-center">
            <div className="col-md-6 text-center text-md-start">
              <small>© {new Date().getFullYear()} Toolora. All rights reserved.</small>
            </div>
            <div className="col-md-6 text-center text-md-end mt-2 mt-md-0">
              <small>Simple. Fast. Free. · {CATEGORIES.length} categories</small>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
