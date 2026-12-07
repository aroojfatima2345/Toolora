
// Caption tracks: choose the right track, download it, parse JSON3 or XML.

import { UA_WEB, fetchWithTimeout } from "./http.js";

export const trackName = (t) => t?.name?.simpleText || t?.name?.runs?.map((r) => r.text).join("") || t.languageCode;

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function parseJson3(data) {
  return (data.events || [])
    .filter((e) => Array.isArray(e.segs))
    .map((e) => ({
      start: (e.tStartMs || 0) / 1000,
      duration: (e.dDurationMs || 0) / 1000,
      text: e.segs.map((s) => s.utf8 || "").join("").replace(/\s+/g, " ").trim(),
    }))
    .filter((s) => s.text);
}

function parseXml(xml) {
  const out = [];
  const re = /<text start="([\d.]+)"(?: dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g;
  let m;

  while ((m = re.exec(xml))) {
    const text = decodeEntities(
      decodeEntities(m[3]).replace(/<[^>]+>/g, "")
    ).replace(/\s+/g, " ").trim();

    if (text) {
      out.push({
        start: Number(m[1]),
        duration: Number(m[2] || 0),
        text,
      });
    }
  }

  return out;
}

export async function fetchSegments(baseUrl, deadline = null) {
  const headers = { "User-Agent": UA_WEB };
  const url = new URL(baseUrl);

  url.searchParams.set("fmt", "json3");

  const res = await fetchWithTimeout(url, { headers }, 9000, deadline);

  if (res.ok) {
    const body = await res.text();

    if (body.trim()) {
      try {
        const segs = parseJson3(JSON.parse(body));
        if (segs.length) return segs;
      } catch {
        // Fall through to XML.
      }
    }
  }

  url.searchParams.delete("fmt");

  const xmlRes = await fetchWithTimeout(url, { headers }, 9000, deadline);

  if (!xmlRes.ok) return [];

  return parseXml(await xmlRes.text());
}

const base = (code) => String(code || "").toLowerCase().split("-")[0];

// "auto" selects the video's spoken language.
export function pickTrack(tracks, preferredLang = "auto") {
  const manual = tracks.filter((t) => t.kind !== "asr");

  if (preferredLang === "auto") {
    const spoken = tracks.find((t) => t.kind === "asr");

    if (spoken) {
      return manual.find(
        (t) => base(t.languageCode) === base(spoken.languageCode)
      ) || spoken;
    }

    return manual[0] || tracks[0];
  }

  const lang = preferredLang.toLowerCase();

  return (
    manual.find((t) => t.languageCode.toLowerCase() === lang) ||
    tracks.find((t) => t.languageCode.toLowerCase() === lang) ||
    manual.find((t) => base(t.languageCode) === base(lang)) ||
    tracks.find((t) => base(t.languageCode) === base(lang)) ||
    manual[0] ||
    tracks[0]
  );
}

export const languageBase = base;
