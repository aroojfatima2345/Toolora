// =====================================================================
// Vercel Serverless Function:  GET /api/transcript?v=VIDEO_ID&lang=en
//
// Retrieves the captions YouTube already publishes for a video (manual or
// auto-generated). It does NOT transcribe audio and never invents text:
// if a video has no captions the endpoint returns 404.
//
// Free: runs on the Vercel Hobby plan, no API key. Limitation: YouTube
// sometimes rate-limits or bot-checks cloud IP ranges; the function then
// returns 503 with a clear message. Results are cached at the edge for
// 24 hours to keep request volume low.
// =====================================================================
//
// This file only handles the HTTP request. The logic lives in
// server/transcript/ (player data, caption parsing, errors).

import { parseYouTubeId } from "../src/lib/youtube.js";
import { getTranscript } from "../server/transcript/service.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const videoId = parseYouTubeId(req.query.v || req.query.url);
  if (!videoId) return res.status(400).json({ error: "Please enter a valid YouTube video link." });
  const lang = /^[a-zA-Z-]{2,10}$/.test(req.query.lang || "") ? req.query.lang : "auto";

  try {
    const data = await getTranscript(videoId, lang);
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json(data);
  } catch (err) {
    const status = err.status || (err.name === "AbortError" ? 504 : 502);
    if (!err.status) console.error("transcript error", videoId, err);
    res.setHeader("Cache-Control", status === 404 ? "public, s-maxage=3600" : "no-store");
    return res.status(status).json({
      error: err.status ? err.message : "We could not reach YouTube right now. Please try again shortly.",
    });
  }
}
