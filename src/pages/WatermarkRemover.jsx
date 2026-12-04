import { useCallback, useEffect, useRef, useState } from "react";
import SEO from "../components/SEO";
import JsonLd from "../components/JsonLd";
import { baseName, downloadUrl, formatKb } from "../lib/files";

// Backend: Toolora's own FastAPI service in backend/watermark-ai (YOLO best.pt +
// SimpleLama + FFmpeg). Set VITE_WATERMARK_API_URL in Vercel. Never localhost in production.
// The tool is always shown; until the URL is set, pressing Remove Watermark
// says the server is not connected yet (it never pretends to work).
const API_URL = (import.meta.env.VITE_WATERMARK_API_URL || "").replace(/\/+$/, "");

// Defaults; the real limits are read from the backend's /health.
export const MAX_UPLOAD_MB = 10;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_EXT = [".mp4", ".mov", ".webm", ".avi", ".m4v", ".mkv"];
const DEFAULT_VIDEO_LIMITS = { enabled: true, max_mb: 200, max_seconds: 180, max_side: 1920 };

const DISCLAIMER =
  "Use this tool only on images and videos you own or are authorized to edit. Do not use it to remove copyright notices or ownership marks without permission.";

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How does the watermark remover work?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "An AI detection model finds text, logo and username watermarks automatically. The detected areas are filled in by an inpainting model that rebuilds the background, and the result is scanned again so anything left over is cleaned up too.",
      },
    },
    {
      "@type": "Question",
      name: "Can it remove watermarks from videos?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. Open the Video tab and upload an MP4, MOV, WebM or AVI file. The whole video is scanned, including watermarks that move or only appear near the end, every affected frame is repaired, and the original audio, resolution and frame rate are kept.",
      },
    },
    {
      "@type": "Question",
      name: "Do I need to select the watermark manually?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Detection is automatic. Upload the file and click Remove Watermark.",
      },
    },
    {
      "@type": "Question",
      name: "Can every watermark be removed?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Most text, logo and username watermarks are removed cleanly. Watermarks tiled across the whole picture, or very large semi-transparent ones, may not be fully detected or may leave faint traces. Only remove watermarks from files you own or have permission to edit.",
      },
    },
  ],
};

// ------------------------------------------------------------------ helpers
const friendlyNetworkError = "The watermark service is not reachable right now. Please try again in a moment.";

/** XHR upload so we can show real upload progress. Resolves for any HTTP status. */
function upload(url, file, { responseType = "json", method = "POST", onProgress, signalRef }) {
  return new Promise((resolve, reject) => {
    if (!API_URL) {
      reject(new Error("The watermark removal server is not connected yet. Please try again a little later."));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.responseType = responseType;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve(xhr);
    xhr.onerror = () => reject(new Error(friendlyNetworkError));
    xhr.ontimeout = () => reject(new Error("The upload timed out. Please check your connection and try again."));
    xhr.onabort = () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
    if (signalRef) signalRef.current = xhr;
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  });
}

async function xhrError(xhr, fallback) {
  let detail;
  try {
    const data = xhr.responseType === "blob" ? JSON.parse(await xhr.response.text()) : xhr.response;
    detail = typeof data?.detail === "string" ? data.detail : null;
  } catch {
    detail = null;
  }
  if (detail) return detail;
  if (xhr.status === 413) return "This file is too large.";
  if (xhr.status === 429) return "Too many requests. Please wait a while and try again.";
  if (xhr.status === 0 || xhr.status >= 502) return friendlyNetworkError;
  return fallback;
}

const formatDuration = (s) => {
  if (!Number.isFinite(s)) return "–";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

function useApiLimits() {
  const [limits, setLimits] = useState({ image_mb: MAX_UPLOAD_MB, video: DEFAULT_VIDEO_LIMITS });
  useEffect(() => {
    if (!API_URL) return;
    const controller = new AbortController();
    fetch(`${API_URL}/health`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (h) =>
          h &&
          setLimits({
            image_mb: h.max_upload_mb || MAX_UPLOAD_MB,
            video: { ...DEFAULT_VIDEO_LIMITS, ...(h.video || {}) },
          }),
      )
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return limits;
}

// ------------------------------------------------------------------ shared UI
function DropZone({ accept, icon, title, hint, buttonLabel, onFile, disabled }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);
  const pick = (files) => files?.[0] && onFile(files[0]);
  return (
    <div
      className={`upload-area drop-zone${over ? " is-over" : ""}`}
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) pick(e.dataTransfer.files);
      }}
    >
      <div className="upload-icon" aria-hidden="true">
        {icon}
      </div>
      <h2 className="h4">{title}</h2>
      <p className="mb-2">Drag and drop here, or</p>
      <span className="upload-btn">{buttonLabel}</span>
      <p className="small text-muted mt-3 mb-0">{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        aria-label={buttonLabel}
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function ProgressBar({ value, label, striped }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="mb-3">
      <div className="d-flex justify-content-between small mb-1">
        <span>{label}</span>
        <span className="fw-semibold">{v}%</span>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-label={label}
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{ height: 10 }}
      >
        <div
          className={`progress-bar${striped ? " progress-bar-striped progress-bar-animated" : ""}`}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}

function CompareSlider({ before, after }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="compare-slider">
      <img src={before} alt="Original image with watermark" draggable={false} />
      <div className="compare-after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        <img src={after} alt="Image after watermark removal" draggable={false} />
      </div>
      <div className="compare-handle" style={{ left: `${pos}%` }} aria-hidden="true" />
      <span className="compare-tag start-0">Before</span>
      <span className="compare-tag end-0">After</span>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Drag to compare before and after"
      />
    </div>
  );
}

function Alert({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
      <span className="flex-grow-1">{message}</span>
      {onRetry && (
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ image tab
function ImageRemover({ maxMb }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [dims, setDims] = useState(null);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | uploading | processing | done
  const [uploadPct, setUploadPct] = useState(0);
  const [error, setError] = useState("");
  const xhrRef = useRef(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => () => result && URL.revokeObjectURL(result.url), [result]);
  useEffect(() => () => xhrRef.current?.abort(), []);

  const choose = (selected) => {
    setError("");
    if (!IMAGE_TYPES.includes(selected.type)) return setError("Please choose a JPG, PNG or WebP image.");
    if (selected.size > maxMb * 1024 * 1024) return setError(`Please choose an image smaller than ${maxMb} MB.`);
    if (!selected.size) return setError("This file is empty.");
    xhrRef.current?.abort();
    setResult(null);
    setStatus("idle");
    setFile(selected);
    const url = URL.createObjectURL(selected);
    setPreview(url);
    const img = new Image();
    img.onload = () => setDims({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => setError("This image could not be opened. It may be damaged.");
    img.src = url;
  };

  const remove = async () => {
    if (!file || status === "uploading" || status === "processing") return;
    setError("");
    setUploadPct(0);
    setStatus("uploading");
    try {
      const xhr = await upload(`${API_URL}/api/watermark/image`, file, {
        responseType: "blob",
        signalRef: xhrRef,
        onProgress: (p) => {
          setUploadPct(p);
          if (p >= 100) setStatus("processing");
        },
      });
      if (xhr.status !== 200)
        throw new Error(await xhrError(xhr, "The watermark could not be removed. Please try again."));
      const blob = xhr.response;
      if (!blob || !blob.type.startsWith("image/"))
        throw new Error("The server sent an unexpected response. Please try again.");
      setResult({
        url: URL.createObjectURL(blob),
        size: blob.size,
        ms: Number(xhr.getResponseHeader("X-Processing-Ms")) || null,
        regions: Number(xhr.getResponseHeader("X-Regions")) || 0,
      });
      setStatus("done");
    } catch (err) {
      if (err.name === "AbortError") return;
      setStatus("idle");
      setError(err.message);
    }
  };

  const reset = () => {
    xhrRef.current?.abort();
    setFile(null);
    setPreview("");
    setDims(null);
    setResult(null);
    setStatus("idle");
    setError("");
  };

  const busy = status === "uploading" || status === "processing";

  return (
    <div>
      <Alert message={error} onRetry={file && !busy && status !== "done" && error ? remove : null} />

      {!file && (
        <DropZone
          accept={IMAGE_TYPES.join(",")}
          icon="🖼️"
          title="Upload an image"
          buttonLabel="Browse Files"
          hint={`JPG, PNG or WebP · up to ${maxMb} MB · original size and quality kept`}
          onFile={choose}
        />
      )}

      {file && (
        <>
          {result ? (
            <CompareSlider before={preview} after={result.url} />
          ) : (
            <div className="text-center">
              <img src={preview} alt="Original" className="tool-preview" style={{ maxHeight: 460 }} />
            </div>
          )}

          <div className="file-info mt-3">
            <p>
              <strong>{file.name}</strong> · {formatKb(file.size)}
              {dims && ` · ${dims.w}×${dims.h}px`}
              {result && ` · ${result.regions} area${result.regions === 1 ? "" : "s"} cleaned`}
              {result?.ms ? ` · ${(result.ms / 1000).toFixed(1)}s` : ""}
            </p>
          </div>

          {status === "uploading" && <ProgressBar value={uploadPct} label="Uploading" />}
          {status === "processing" && <ProgressBar value={100} label="Detecting and removing watermarks…" striped />}

          <div className="d-flex gap-2 justify-content-center flex-wrap">
            {!result && (
              <button type="button" className="btn btn-primary btn-lg px-4" onClick={remove} disabled={busy}>
                {busy ? "Removing watermark…" : "Remove Watermark"}
              </button>
            )}
            {result && (
              <button
                type="button"
                className="btn btn-success btn-lg px-4"
                onClick={() => downloadUrl(result.url, `${baseName(file.name)}-no-watermark.png`)}
              >
                Download Image
              </button>
            )}
            <button type="button" className="btn btn-outline-secondary btn-lg px-4" onClick={reset}>
              {result ? "New Image" : busy ? "Cancel" : "Reset"}
            </button>
          </div>
          {result && (
            <p className="small text-muted text-center mt-3 mb-0">
              Drag the slider to compare. Saved as a lossless PNG at the original {dims ? `${dims.w}×${dims.h}` : ""}{" "}
              size.
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ video tab
function VideoRemover({ limits }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [meta, setMeta] = useState(null); // {duration, width, height} from the browser (may be null for AVI)
  const [status, setStatus] = useState("idle"); // idle | uploading | processing | done
  const [uploadPct, setUploadPct] = useState(0);
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const xhrRef = useRef(null);
  const pollRef = useRef(null);
  const jobIdRef = useRef(null);

  const stopPolling = () => {
    clearTimeout(pollRef.current);
    pollRef.current = null;
  };

  const deleteJob = useCallback((id) => {
    if (id) fetch(`${API_URL}/api/watermark/jobs/${id}`, { method: "DELETE", keepalive: true }).catch(() => {});
  }, []);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(
    () => () => {
      xhrRef.current?.abort();
      stopPolling();
    },
    [],
  );

  const choose = (selected) => {
    setError("");
    const name = selected.name.toLowerCase();
    if (!VIDEO_EXT.some((ext) => name.endsWith(ext))) return setError("Please choose an MP4, MOV, WebM or AVI video.");
    if (selected.size > limits.max_mb * 1024 * 1024)
      return setError(`Please choose a video smaller than ${limits.max_mb} MB.`);
    if (!selected.size) return setError("This file is empty.");
    setFile(selected);
    setJob(null);
    setMeta(null);
    setStatus("idle");
    const url = URL.createObjectURL(selected);
    setPreview(url);
    // Read duration/resolution in the browser to warn early. Some formats (AVI)
    // can't be previewed by browsers — the server then checks them.
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      const m = { duration: v.duration, width: v.videoWidth, height: v.videoHeight };
      setMeta(m);
      if (Number.isFinite(m.duration) && m.duration > limits.max_seconds + 0.5)
        setError(
          `This video is ${formatDuration(m.duration)} long. The limit is ${formatDuration(limits.max_seconds)} — please trim it first.`,
        );
      else if (Math.max(m.width, m.height) > limits.max_side)
        setError(`This video is ${m.width}×${m.height}. The limit is ${limits.max_side}px on the long side (1080p).`);
    };
    v.src = url;
  };

  const poll = (id) => {
    fetch(`${API_URL}/api/watermark/jobs/${id}`, { cache: "no-store" })
      .then(async (r) => {
        if (jobIdRef.current !== id) return;
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.detail || "The processing job was lost. Please upload the video again.");
        }
        const s = await r.json();
        setJob(s);
        if (s.status === "done") {
          setStatus("done");
        } else if (s.status === "error") {
          setStatus("idle");
          setError(s.error || "The video could not be processed.");
        } else if (s.status === "cancelled") {
          setStatus("idle");
        } else {
          pollRef.current = setTimeout(() => poll(id), 1000);
        }
      })
      .catch((err) => {
        if (jobIdRef.current !== id) return;
        if (err instanceof TypeError) {
          pollRef.current = setTimeout(() => poll(id), 3000); // brief network hiccup: keep trying
          return;
        }
        setStatus("idle");
        setError(err.message);
      });
  };

  const start = async () => {
    if (!file || status === "uploading" || status === "processing") return;
    setError("");
    setUploadPct(0);
    setJob(null);
    setStatus("uploading");
    try {
      const xhr = await upload(`${API_URL}/api/watermark/video`, file, { signalRef: xhrRef, onProgress: setUploadPct });
      if (xhr.status !== 202)
        throw new Error(await xhrError(xhr, "The video could not be uploaded. Please try again."));
      const created = xhr.response;
      if (!created?.job_id) throw new Error("The server sent an unexpected response. Please try again.");
      jobIdRef.current = created.job_id;
      setJob(created);
      setStatus("processing");
      poll(created.job_id);
    } catch (err) {
      if (err.name === "AbortError") return;
      setStatus("idle");
      setError(err.message);
    }
  };

  const cancel = () => {
    xhrRef.current?.abort();
    stopPolling();
    deleteJob(jobIdRef.current);
    jobIdRef.current = null;
    setJob(null);
    setStatus("idle");
  };

  const reset = () => {
    cancel();
    setFile(null);
    setPreview("");
    setMeta(null);
    setError("");
  };

  const resultUrl = job?.status === "done" ? `${API_URL}/api/watermark/jobs/${job.job_id}/result` : "";
  const busy = status === "uploading" || status === "processing";
  const out = job?.output;

  return (
    <div>
      <Alert
        message={error}
        onRetry={file && !busy && status !== "done" && error && !/limit|choose/i.test(error) ? start : null}
      />

      {!file && (
        <DropZone
          accept={VIDEO_EXT.join(",") + ",video/*"}
          icon="🎬"
          title="Upload a video"
          buttonLabel="Browse Files"
          hint={`MP4, MOV, WebM or AVI · up to ${limits.max_mb} MB · up to ${formatDuration(limits.max_seconds)} min · up to 1080p`}
          onFile={choose}
        />
      )}

      {file && (
        <>
          <div className="row g-3">
            <div className={status === "done" ? "col-md-6" : "col-12"}>
              <p className="small fw-semibold mb-1">Original</p>
              <video src={preview} controls playsInline className="tool-video" />
            </div>
            {status === "done" && (
              <div className="col-md-6">
                <p className="small fw-semibold mb-1">Watermark removed</p>
                <video src={resultUrl} controls playsInline className="tool-video" />
              </div>
            )}
          </div>

          <div className="file-info mt-3">
            <p>
              <strong>{file.name}</strong> · {formatKb(file.size)}
              {meta?.width ? ` · ${meta.width}×${meta.height}` : ""}
              {Number.isFinite(meta?.duration) ? ` · ${formatDuration(meta.duration)}` : ""}
            </p>
            {out && (
              <p>
                <strong>Result:</strong> MP4 · {out.width}×{out.height} · {formatDuration(out.duration)} · {out.fps} fps
                {out.has_audio ? " · audio kept" : " · no audio track"}
                {job.stats
                  ? ` · ${job.stats.repaired_frames.toLocaleString()} frames repaired in ${Math.round(job.elapsed)}s`
                  : ""}
              </p>
            )}
          </div>

          {status === "uploading" && <ProgressBar value={uploadPct} label="Uploading video" />}
          {status === "processing" && job && (
            <div aria-live="polite">
              <ProgressBar value={job.progress} label="Overall progress" />
              <p className="small text-muted mb-3">
                {job.status === "queued"
                  ? `Waiting in queue${job.queue_position ? ` (position ${job.queue_position})` : ""}…`
                  : `${job.phase_label}${job.frames_total ? ` · frame ${Math.min(job.frames_done, job.frames_total).toLocaleString()} of ${job.frames_total.toLocaleString()}` : ""}`}
                <br />
                Keep this tab open. Longer videos can take several minutes.
              </p>
            </div>
          )}

          <div className="d-flex gap-2 justify-content-center flex-wrap">
            {status !== "done" && (
              <button type="button" className="btn btn-primary btn-lg px-4" onClick={start} disabled={busy}>
                {busy ? "Processing…" : "Remove Watermark"}
              </button>
            )}
            {status === "done" && (
              <a className="btn btn-success btn-lg px-4" href={`${resultUrl}?download=1`} download>
                Download Video
              </a>
            )}
            {busy ? (
              <button type="button" className="btn btn-outline-danger btn-lg px-4" onClick={cancel}>
                Cancel
              </button>
            ) : (
              <button type="button" className="btn btn-outline-secondary btn-lg px-4" onClick={reset}>
                {status === "done" ? "New Video" : "Reset"}
              </button>
            )}
          </div>
          {status === "done" && (
            <p className="small text-muted text-center mt-3 mb-0">
              The result stays available for {Math.max(1, Math.round((job.expires_in || 1800) / 60))} minutes, then it
              is deleted from our server.
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ page
function WatermarkRemover() {
  const [tab, setTab] = useState("image");
  const limits = useApiLimits();

  // Links to /watermark-remover#video open the Video tab. Read after hydration
  // (the prerendered HTML always shows the Image tab).
  useEffect(() => {
    const sync = () => setTab(window.location.hash === "#video" ? "video" : "image");
    const frame = requestAnimationFrame(sync);
    window.addEventListener("hashchange", sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  const switchTab = (next) => {
    setTab(next);
    window.history.replaceState(null, "", next === "video" ? "#video" : window.location.pathname);
  };

  const tabs = [
    { id: "image", label: "🖼️ Image Watermark Remover" },
    { id: "video", label: "🎬 Video Watermark Remover" },
  ];

  return (
    <main className="compressor-page">
      <SEO path="/watermark-remover" />
      <JsonLd data={faqSchema} />

      <div className="container py-5">
        <header className="text-center mb-5">
          <div className="hero-badge mb-3">💧 AI Image &amp; Video Tool</div>
          <h1 className="fw-bold">Watermark Remover</h1>
          <p className="text-muted mx-auto" style={{ maxWidth: 700 }}>
            Remove text, logo and username watermarks from photos and videos. The AI finds them automatically — no
            brushes, no manual selection.
          </p>
        </header>

        <section className="compressor-box mx-auto" aria-label="Watermark remover">
          <>
            <div className="wm-tabs mb-4" role="tablist" aria-label="Choose image or video">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls={`panel-${t.id}`}
                  className={`wm-tab${tab === t.id ? " active" : ""}`}
                  onClick={() => switchTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {/* Both panels stay mounted so switching tabs never loses work in progress. */}
            <div role="tabpanel" id="panel-image" aria-labelledby="tab-image" hidden={tab !== "image"}>
              <ImageRemover maxMb={limits.image_mb} />
            </div>
            <div role="tabpanel" id="panel-video" aria-labelledby="tab-video" hidden={tab !== "video"}>
              {limits.video.enabled ? (
                <VideoRemover limits={limits.video} />
              ) : (
                <div className="alert alert-warning mb-0">Video watermark removal is temporarily unavailable.</div>
              )}
            </div>
          </>
          <p className="small text-muted mt-4 mb-0 text-center">⚠️ {DISCLAIMER}</p>
        </section>

        <article className="tool-information mx-auto mt-5">
          <h2>Remove watermarks from photos and videos automatically</h2>
          <p>
            The watermark remover combines two AI models. A detection model trained on text and logo watermarks marks
            the areas to fix, then an inpainting model rebuilds the background inside those areas. The result is scanned
            again and anything still visible is cleaned up. Only the watermark areas are changed — the rest of your file
            stays as it was.
          </p>
          <h2 className="mt-4">How to remove a watermark from an image</h2>
          <ol>
            <li>Choose the Image tab and drop in a JPG, PNG or WebP file (up to {limits.image_mb} MB).</li>
            <li>
              Click <strong>Remove Watermark</strong>.
            </li>
            <li>Drag the slider to compare before and after, then download the PNG.</li>
          </ol>
          <h2 className="mt-4">How to remove a watermark from a video</h2>
          <ol>
            <li>Choose the Video tab and drop in an MP4, MOV, WebM or AVI file.</li>
            <li>
              Click <strong>Remove Watermark</strong> and keep the tab open while the progress bar runs.
            </li>
            <li>Play both videos to compare, then download the MP4 — with the original audio.</li>
          </ol>
          <p>
            The whole video is scanned, not just the first frame, so watermarks that move, appear part-way through or
            only show up at the end are found and removed on every frame where they appear.
          </p>
          <h2 className="mt-4">Use it responsibly</h2>
          <p>{DISCLAIMER}</p>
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

export default WatermarkRemover;
