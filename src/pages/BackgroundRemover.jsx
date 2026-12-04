import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SEO from "../components/SEO";
import JsonLd from "../components/JsonLd";
import { baseName, downloadUrl, formatKb } from "../lib/files";

// In-browser AI background removal (transformers.js + ONNX Runtime Web).
// Model: Xenova/modnet (Apache-2.0). The model (~25 MB) is downloaded once from
// Hugging Face's CDN and cached by the browser; the image itself never leaves
// the device. Swap MODEL_ID for "onnx-community/BiRefNet_lite" (MIT) if you
// want better edges on products at the cost of a larger download.
const MODEL_ID = "Xenova/modnet";
const MAX_BYTES = 15 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

let segmenterPromise = null;
async function getSegmenter(onProgress) {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { pipeline, env } = await import("@huggingface/transformers");
      env.allowLocalModels = false;
      const device = typeof navigator !== "undefined" && navigator.gpu ? "webgpu" : "wasm";
      return pipeline("background-removal", MODEL_ID, {
        device,
        dtype: device === "webgpu" ? "fp32" : "q8",
        progress_callback: onProgress,
      });
    })().catch((err) => {
      segmenterPromise = null; // allow retry after a network failure
      throw err;
    });
  }
  return segmenterPromise;
}

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How do I remove the background from an image?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Upload a JPG, PNG or WebP image and click Remove Background. The AI model separates the subject from the background and you can download a transparent PNG.",
      },
    },
    {
      "@type": "Question",
      name: "Is my photo uploaded?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. The background remover runs in your browser. Only the AI model is downloaded the first time you use it.",
      },
    },
    {
      "@type": "Question",
      name: "Why is the first run slower?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "The first time, your browser downloads the AI model (about 25 MB). It is cached, so later images are processed much faster.",
      },
    },
  ],
};

function BackgroundRemover() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | loading-model | processing | done
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const startedAt = useRef(0);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => () => result && URL.revokeObjectURL(result.url), [result]);

  const handleUpload = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (!ACCEPTED.includes(selected.type)) return setError("Please choose a JPG, PNG or WebP image.");
    if (selected.size > MAX_BYTES) return setError("Please choose an image smaller than 15 MB.");
    setError("");
    setResult(null);
    setStatus("idle");
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const removeBackground = async () => {
    if (!preview) return;
    setError("");
    startedAt.current = performance.now();
    try {
      setStatus("loading-model");
      const segmenter = await getSegmenter((p) => {
        if (p.status === "progress" && typeof p.progress === "number") setProgress(Math.round(p.progress));
      });
      setStatus("processing");
      const [output] = await segmenter(preview);
      const blob = await output.toBlob("image/png");
      setResult({
        url: URL.createObjectURL(blob),
        size: blob.size,
        seconds: ((performance.now() - startedAt.current) / 1000).toFixed(1),
      });
      setStatus("done");
    } catch (err) {
      console.error(err);
      setStatus("idle");
      setError(
        "The background could not be removed. Check your internet connection (the AI model is downloaded on first use) and try again, or use a smaller image."
      );
    }
  };

  const reset = () => {
    setFile(null);
    setPreview("");
    setResult(null);
    setStatus("idle");
    setError("");
  };

  const busy = status === "loading-model" || status === "processing";

  return (
    <main className="compressor-page">
      <SEO path="/background-remover" />
      <JsonLd data={faqSchema} />

      <div className="container py-5">
        <header className="text-center mb-5">
          <div className="hero-badge mb-3">✂️ AI Image Tool</div>
          <h1 className="fw-bold">Background Remover</h1>
          <p className="text-muted mx-auto" style={{ maxWidth: 700 }}>
            Remove the background from a photo automatically and download a transparent PNG. Free, no sign-up, and
            your image is processed on your own device.
          </p>
        </header>

        <section className="compressor-box mx-auto" aria-label="Background remover">
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          {!file && (
            <label className="upload-area">
              <div className="upload-icon">🖼️</div>
              <h2 className="h4">Upload an Image</h2>
              <p>JPG, PNG or WebP up to 15 MB.</p>
              <span className="upload-btn">Choose Image</span>
              <input type="file" accept={ACCEPTED.join(",")} onChange={handleUpload} aria-label="Choose an image" hidden />
            </label>
          )}

          {file && (
            <div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <p className="small fw-semibold mb-1">Original</p>
                  <img src={preview} alt="Original" className="tool-preview" />
                </div>
                <div className="col-md-6">
                  <p className="small fw-semibold mb-1">Result</p>
                  <div className="checkerboard d-flex align-items-center justify-content-center" style={{ minHeight: 200 }}>
                    {result ? (
                      <img src={result.url} alt="Image with background removed" className="tool-preview" />
                    ) : (
                      <span className="text-muted small p-4 text-center" role="status" aria-live="polite">
                        {status === "loading-model" && `Downloading AI model… ${progress}%`}
                        {status === "processing" && "Removing background…"}
                        {status === "idle" && "Click Remove Background"}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="file-info">
                <p>
                  <strong>File:</strong> {file.name} ({formatKb(file.size)})
                  {result && ` · done in ${result.seconds}s · PNG ${formatKb(result.size)}`}
                </p>
              </div>

              <div className="d-flex gap-3 justify-content-center flex-wrap">
                {!result && (
                  <button type="button" className="btn btn-primary px-4" onClick={removeBackground} disabled={busy}>
                    {busy ? "Working…" : "Remove Background"}
                  </button>
                )}
                {result && (
                  <button
                    type="button"
                    className="btn btn-success px-4"
                    onClick={() => downloadUrl(result.url, `${baseName(file.name)}-no-bg.png`)}
                  >
                    Download PNG
                  </button>
                )}
                <button type="button" className="btn btn-outline-danger px-4" onClick={reset} disabled={busy}>
                  Remove
                </button>
              </div>
            </div>
          )}
        </section>

        <article className="tool-information mx-auto mt-5">
          <h2>Free background remover and transparent background maker</h2>
          <p>
            Toolora&apos;s background remover uses an AI segmentation model to find the main subject of a photo and
            make everything else transparent. It works best on portraits and photos with a clear subject. Busy
            backgrounds, hair against similar colors and very small subjects can leave rough edges.
          </p>

          <h2 className="mt-4">How to remove a background</h2>
          <ol>
            <li>Choose a JPG, PNG or WebP image.</li>
            <li>
              Click <strong>Remove Background</strong>. The first run downloads the AI model.
            </li>
            <li>Check the result on the checkerboard (checkerboard = transparent).</li>
            <li>
              Click <strong>Download PNG</strong>. PNG keeps the transparency.
            </li>
          </ol>

          <p>
            Need to fit a size limit afterwards? Use the <Link to="/image-resizer">image resizer</Link> or{" "}
            <Link to="/image-compressor">image compressor</Link>. For tips on clean cut-outs, read{" "}
            <Link to="/blog/how-to-remove-image-background">how to remove an image background</Link>.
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

export default BackgroundRemover;
