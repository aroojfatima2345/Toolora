import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SEO from "../components/SEO";
import JsonLd from "../components/JsonLd";
import { baseName, downloadUrl, formatKb, loadImage } from "../lib/files";

const MAX_BYTES = 25 * 1024 * 1024;

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How do I convert PNG to JPG?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Choose a PNG image, pick a quality level and a background color for transparent areas, click Convert to JPG and download the result.",
      },
    },
    {
      "@type": "Question",
      name: "What happens to transparent areas when converting PNG to JPG?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "JPG does not support transparency, so transparent pixels are filled with the background color you choose (white by default).",
      },
    },
    {
      "@type": "Question",
      name: "Is my PNG uploaded to a server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. The conversion happens in your browser using the canvas API, so the image never leaves your device.",
      },
    },
  ],
};

function PngToJpg() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [quality, setQuality] = useState(90);
  const [background, setBackground] = useState("#ffffff");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Release object URLs when they are replaced.
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => () => result && URL.revokeObjectURL(result.url), [result]);

  const handleUpload = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.type !== "image/png") {
      setError("Please choose a PNG image.");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("Please choose a PNG smaller than 25 MB.");
      return;
    }
    setError("");
    setResult(null);
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const convert = async () => {
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      const img = await loadImage(preview);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality / 100));
      if (!blob) throw new Error("Conversion failed in this browser.");
      setResult({ url: URL.createObjectURL(blob), size: blob.size, width: canvas.width, height: canvas.height });
    } catch (err) {
      setError(err.message || "Conversion failed.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview("");
    setResult(null);
    setError("");
  };

  return (
    <main className="compressor-page">
      <SEO path="/png-to-jpg" />
      <JsonLd data={faqSchema} />

      <div className="container py-5">
        <header className="text-center mb-5">
          <div className="hero-badge mb-3">🔁 Image Converter</div>
          <h1 className="fw-bold">PNG to JPG Converter</h1>
          <p className="text-muted mx-auto" style={{ maxWidth: 700 }}>
            Convert PNG images to JPG online for free. Pick the quality, choose a background color for transparent
            areas and download a smaller JPG — all inside your browser.
          </p>
        </header>

        <section className="compressor-box mx-auto" aria-label="PNG to JPG converter">
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          {!file && (
            <label className="upload-area">
              <div className="upload-icon">🖼️</div>
              <h2 className="h4">Upload PNG Image</h2>
              <p>PNG files up to 25 MB.</p>
              <span className="upload-btn">Choose PNG</span>
              <input type="file" accept="image/png" onChange={handleUpload} aria-label="Choose a PNG image" hidden />
            </label>
          )}

          {file && (
            <div>
              <div className="preview-area checkerboard">
                <img src={result?.url || preview} alt={`Preview of ${file.name}`} className="preview-image" />
              </div>

              <div className="file-info">
                <p>
                  <strong>File:</strong> {file.name}
                </p>
                <p>
                  <strong>PNG size:</strong> {formatKb(file.size)}
                  {result && (
                    <>
                      {" "}
                      → <strong>JPG size:</strong> {formatKb(result.size)} ({result.width}×{result.height}px)
                    </>
                  )}
                </p>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-md-8">
                  <label htmlFor="jpgQuality" className="form-label fw-semibold">
                    JPG quality: {quality}%
                  </label>
                  <input
                    id="jpgQuality"
                    type="range"
                    className="form-range"
                    min="40"
                    max="100"
                    value={quality}
                    onChange={(e) => {
                      setQuality(Number(e.target.value));
                      setResult(null);
                    }}
                  />
                </div>
                <div className="col-md-4">
                  <label htmlFor="jpgBg" className="form-label fw-semibold">
                    Background for transparency
                  </label>
                  <input
                    id="jpgBg"
                    type="color"
                    className="form-control form-control-color w-100"
                    value={background}
                    onChange={(e) => {
                      setBackground(e.target.value);
                      setResult(null);
                    }}
                  />
                </div>
              </div>

              <div className="d-flex gap-3 justify-content-center flex-wrap">
                <button type="button" className="btn btn-primary px-4" onClick={convert} disabled={busy}>
                  {busy ? "Converting…" : "Convert to JPG"}
                </button>
                {result && (
                  <button
                    type="button"
                    className="btn btn-success px-4"
                    onClick={() => downloadUrl(result.url, `${baseName(file.name)}.jpg`)}
                  >
                    Download JPG
                  </button>
                )}
                <button type="button" className="btn btn-outline-danger px-4" onClick={reset}>
                  Remove
                </button>
              </div>
            </div>
          )}
        </section>

        <article className="tool-information mx-auto mt-5">
          <h2>Free PNG to JPG converter</h2>
          <p>
            PNG files are lossless and often large, especially for photos. Converting a PNG to JPG usually makes the
            file several times smaller, which is ideal for email attachments, online forms and faster web pages.
          </p>

          <h2 className="mt-4">How to convert PNG to JPG</h2>
          <ol>
            <li>
              Click <strong>Choose PNG</strong> and select your image.
            </li>
            <li>Set the JPG quality (90% is a good balance of size and detail).</li>
            <li>Pick the background color that will replace transparent areas.</li>
            <li>
              Click <strong>Convert to JPG</strong>, then <strong>Download JPG</strong>.
            </li>
          </ol>

          <h2 className="mt-4">When should you keep PNG instead?</h2>
          <p>
            Keep PNG for logos, icons, screenshots with sharp text and anything that needs a transparent background.
            Use JPG for photographs. Our guide <Link to="/blog/jpg-vs-png">JPG vs PNG</Link> explains the
            differences, and you can go the other way with the <Link to="/jpg-to-png">JPG to PNG converter</Link>.
          </p>

          <h2 className="mt-4">FAQ</h2>
          {faqSchema.mainEntity.map((q) => (
            <div key={q.name}>
              <h3 className="h5 mt-3">{q.name}</h3>
              <p>{q.acceptedAnswer.text}</p>
            </div>
          ))}
        </article>
      </div>
    </main>
  );
}

export default PngToJpg;
