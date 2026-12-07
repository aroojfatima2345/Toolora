import { useEffect, useMemo, useRef, useState } from "react";
import { parseYouTubeId, formatTimestamp, isTranscriptPayload, toSrt, transcriptFileName } from "../lib/youtube";
import { downloadUrl } from "../lib/files";

// Backend: api/transcript.js (Toolora's own Vercel serverless function).
// Override with VITE_TRANSCRIPT_API_URL only if you host the API elsewhere.
const API = (import.meta.env.VITE_TRANSCRIPT_API_URL || "/api/transcript").replace(/\/+$/, "");

function toParagraphs(segments) {
  // Join caption lines into readable paragraphs (~every 45 seconds or sentence end).
  const paragraphs = [];
  let current = [];
  let startedAt = 0;
  for (const seg of segments) {
    if (!current.length) startedAt = seg.start;
    current.push(seg.text);
    if (seg.start - startedAt > 45 && /[.!?]["')\]]?$/.test(seg.text)) {
      paragraphs.push(current.join(" "));
      current = [];
    }
  }
  if (current.length) paragraphs.push(current.join(" "));
  return paragraphs.join("\n\n");
}

const REQUEST_TIMEOUT_MS = 50000;

function errorForStatus(status, body) {
  if (body?.error) return body.error;
  if (status === 400) return "Please enter a valid YouTube video link.";
  if (status === 404) return "No transcript is available for this video.";
  if (status === 429 || status === 503) return "YouTube is busy right now. Please try again in a few minutes.";
  return "The transcript could not be loaded. Please try again.";
}

async function copyText(text) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Fallback for browsers / non-HTTPS pages without the async clipboard API.
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("copy failed");
}

/**
 * The complete YouTube transcript box: link input, "Get Transcript" button,
 * transcript view, copy and TXT/SRT download. Used on the tool page and inside
 * blog guides. `headingLevel` keeps the page's heading order correct.
 */
function TranscriptTool({ headingLevel = 2, id = "ytUrl" }) {
  const [url, setUrl] = useState("");
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const [error, setError] = useState(null); // { message, retryable }
  const [showTimes, setShowTimes] = useState(true);
  const [copied, setCopied] = useState(false);
  const requestRef = useRef(null);
  const lastRequestRef = useRef(null);

  // Cancel any request still running when the user leaves the page.
  useEffect(() => () => requestRef.current?.abort(), []);

  const segments = useMemo(() => data?.segments ?? [], [data]);

  const plainText = useMemo(() => {
    if (!segments.length) return "";
    return showTimes
      ? segments.map((s) => `[${formatTimestamp(s.start)}] ${s.text}`).join("\n")
      : toParagraphs(segments);
  }, [segments, showTimes]);

  const wordCount = useMemo(
    () => segments.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0),
    [segments]
  );

  const fetchTranscript = async (videoId, lang) => {
    requestRef.current?.abort(); // only the latest request may update the page
    const controller = new AbortController();
    requestRef.current = controller;
    lastRequestRef.current = { videoId, lang };
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    setError(null);
    setCopied(false);
    setStatus("loading");
    try {
      const params = new URLSearchParams({ v: videoId });
      if (lang) params.set("lang", lang);
      const res = await fetch(`${API}?${params}`, { signal: controller.signal, headers: { Accept: "application/json" } });

      const isJson = (res.headers.get("content-type") || "").includes("application/json");
      const body = isJson ? await res.json().catch(() => null) : null;
      if (!isJson || !body) {
        throw Object.assign(
          new Error(
            import.meta.env.DEV
              ? "The transcript API did not answer with JSON. Restart `npm run dev` so the local /api/transcript route loads."
              : "The transcript service sent an unexpected response. Please try again shortly."
          ),
          { retryable: true }
        );
      }
      if (!res.ok) {
        throw Object.assign(new Error(errorForStatus(res.status, body)), {
          retryable: res.status === 429 || res.status >= 500,
        });
      }
      if (!isTranscriptPayload(body)) {
        throw Object.assign(new Error("The transcript service returned incomplete data. Please try again."), {
          retryable: true,
        });
      }
      setData(body);
      setStatus("done");
    } catch (err) {
      if (controller.signal.aborted && !timedOut) return; // replaced by a newer request
      if (import.meta.env.DEV) console.error("Transcript request failed:", err);
      let message = err.message;
      let retryable = Boolean(err.retryable);
      if (timedOut) {
        message = "YouTube took too long to respond. Please try again.";
        retryable = true;
      } else if (err instanceof TypeError) {
        message = "The transcript service is not reachable. Check your connection and try again.";
        retryable = true;
      }
      setError({ message, retryable });
      setStatus("error"); // a transcript already on screen (language switch) stays visible
    } finally {
      clearTimeout(timer);
      if (requestRef.current === controller) requestRef.current = null;
    }
  };

  const generate = (event) => {
    event?.preventDefault();
    if (status === "loading") return;
    const videoId = parseYouTubeId(url);
    if (!videoId) {
      setError({
        message:
          "That doesn't look like a YouTube video link. Paste a link like https://www.youtube.com/watch?v=… or https://youtu.be/…",
        retryable: false,
      });
      setStatus("error");
      return;
    }
    if (data?.videoId !== videoId) setData(null);
    fetchTranscript(videoId);
  };

  // Language switch always reloads the video already shown, even if the input was edited since.
  const changeLanguage = (lang) => data && fetchTranscript(data.videoId, lang);

  const retry = () => {
    const last = lastRequestRef.current;
    if (last) fetchTranscript(last.videoId, last.lang);
  };

  const copy = async () => {
    if (!plainText) return;
    try {
      await copyText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError({ message: "Your browser blocked copying. Select the text and copy it manually.", retryable: false });
    }
  };

  const saveFile = (content, ext, type) => {
    const blob = new Blob([content], { type: `${type};charset=utf-8` });
    const objectUrl = URL.createObjectURL(blob);
    downloadUrl(objectUrl, transcriptFileName(data.title, data.videoId, ext));
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const downloadTxt = () => {
    if (!plainText) return;
    const header = data.title ? `${data.title}\nhttps://www.youtube.com/watch?v=${data.videoId}\n\n` : "";
    saveFile(header + plainText + "\n", "txt", "text/plain");
  };

  const downloadSrt = () => {
    if (!segments.length) return;
    saveFile(toSrt(segments), "srt", "application/x-subrip");
  };

  const loading = status === "loading";

  const Heading = `h${headingLevel}`;

  return (
        <section className="compressor-box mx-auto" aria-label="YouTube transcript generator" aria-busy={loading}>
          <form onSubmit={generate} className="d-flex flex-column flex-md-row gap-2" noValidate>
            <label htmlFor={id} className="visually-hidden">
              YouTube video URL
            </label>
            <input
              id={id}
              type="url"
              inputMode="url"
              className="form-control form-control-lg"
              placeholder="https://www.youtube.com/watch?v=..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              autoComplete="off"
            />
            <button type="submit" className="btn btn-primary btn-lg px-4 text-nowrap" disabled={loading || !url.trim()}>
              {loading ? "Getting transcript…" : "Get Transcript"}
            </button>
          </form>

          {error && (
            <div className="alert alert-danger mt-3 mb-0 d-flex flex-wrap align-items-center gap-2" role="alert">
              <span className="flex-grow-1">{error.message}</span>
              {error.retryable && (
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={retry} disabled={loading}>
                  Try again
                </button>
              )}
            </div>
          )}

          {loading && (
            <p className="text-muted text-center mt-4 mb-0" role="status">
              <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
              Fetching the video&apos;s captions from YouTube…
            </p>
          )}

          {status === "idle" && (
            <p className="text-muted small mt-3 mb-0">
              Works with watch links, youtu.be links, Shorts, embed and live links for videos that have captions.
            </p>
          )}

          {data && (
            <div className="mt-4">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                <div style={{ minWidth: 0 }}>
                  <Heading className="h5 fw-bold mb-1 text-break" dir="auto">
                    {data.title || "Transcript"}
                  </Heading>
                  <p className="small text-muted mb-0">
                    {data.author && `${data.author} · `}
                    {data.languageName}
                    {data.translatedFrom
                      ? ` (translated from ${data.translatedFrom.name.replace(/\s*\(auto-generated\)/i, "")})`
                      : data.isAutoGenerated
                        ? " (auto-generated)"
                        : ""} · {segments.length.toLocaleString()} lines ·{" "}
                    {wordCount.toLocaleString()} words
                  </p>
                </div>
                {data.availableLanguages?.length > 1 && (
                  <select
                    className="form-select form-select-sm w-auto mw-100"
                    aria-label="Transcript language"
                    value={data.language}
                    disabled={loading}
                    onChange={(e) => changeLanguage(e.target.value)}
                  >
                    {data.availableLanguages.map((l) => (
                      <option key={`${l.code}-${l.auto}-${Boolean(l.translated)}`} value={l.code}>
                        {l.name}
                        {l.auto && !l.translated ? " (auto)" : ""}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="d-flex flex-wrap gap-2 mb-3">
                <button type="button" className="btn btn-primary" onClick={copy} aria-live="polite">
                  {copied ? "Copied ✓" : "Copy Transcript"}
                </button>
                <button type="button" className="btn btn-success" onClick={downloadTxt}>
                  Download .txt
                </button>
                <button type="button" className="btn btn-outline-success" onClick={downloadSrt}>
                  Download .srt
                </button>
                <div className="form-check form-switch ms-md-auto align-self-center">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    role="switch"
                    id={`${id}-ts`}
                    checked={showTimes}
                    onChange={(e) => setShowTimes(e.target.checked)}
                  />
                  <label className="form-check-label" htmlFor={`${id}-ts`}>
                    Timestamps
                  </label>
                </div>
              </div>

              <div className="transcript-box" tabIndex={0} aria-label="Transcript text" dir="auto">
                {showTimes
                  ? segments.map((s, i) => (
                      <div key={i} className="transcript-line">
                        <a
                          className="ts text-decoration-none"
                          href={`https://www.youtube.com/watch?v=${data.videoId}&t=${Math.floor(s.start)}s`}
                          target="_blank"
                          rel="noopener noreferrer"
                          dir="ltr"
                        >
                          {formatTimestamp(s.start)}
                        </a>
                        <span dir="auto">{s.text}</span>
                      </div>
                    ))
                  : plainText}
              </div>
            </div>
          )}
        </section>
  );
}

export default TranscriptTool;
