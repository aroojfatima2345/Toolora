// Extract an 11-character YouTube video ID from any common URL format.
// Returns null for anything that is not a YouTube video link.
const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

export function parseYouTubeId(input) {
  const raw = String(input || "").trim();
  if (!raw) return null;
  if (ID.test(raw)) return raw;

  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;

  let candidate = null;
  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1];
  } else if (url.pathname === "/watch") {
    candidate = url.searchParams.get("v");
  } else {
    const m = url.pathname.match(/^\/(shorts|embed|live|v|e)\/([^/?#]+)/);
    if (m) candidate = m[2];
  }
  return candidate && ID.test(candidate) ? candidate : null;
}

// True only for the exact shape api/transcript.js returns on success.
// The page must never treat anything else (an HTML page, a JS file served by
// the dev server, an empty object) as a successful transcript.
export function isTranscriptPayload(body) {
  return (
    !!body &&
    typeof body === "object" &&
    typeof body.videoId === "string" &&
    Array.isArray(body.segments) &&
    body.segments.length > 0 &&
    body.segments.every((s) => s && typeof s.text === "string" && Number.isFinite(s.start))
  );
}

function srtTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = String(Math.floor(ms / 3600000)).padStart(2, "0");
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, "0");
  return `${h}:${m}:${s},${String(ms % 1000).padStart(3, "0")}`;
}

// Build a valid SubRip (.srt) file from caption segments. Each cue ends at its
// own duration, clipped so it never overlaps the next cue.
export function toSrt(segments) {
  return segments
    .map((seg, i) => {
      const next = segments[i + 1];
      let end = seg.start + (seg.duration > 0 ? seg.duration : 2);
      if (next && end > next.start) end = next.start;
      if (end <= seg.start) end = seg.start + 0.5;
      return `${i + 1}\n${srtTime(seg.start)} --> ${srtTime(end)}\n${seg.text}\n`;
    })
    .join("\n");
}

// File-system-safe name that keeps Unicode letters (Urdu, Hindi…).
export function transcriptFileName(title, videoId, ext) {
  const base = String(title || "")
    .replace(/[\\/:*?"<>|#%&{}$!'`@+=]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${base ? `${base} - ` : ""}transcript-${videoId}.${ext}`;
}

export function formatTimestamp(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
