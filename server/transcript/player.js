// Fetch YouTube's player data for a video (it lists the caption tracks).
// Tries the Android player API first, then the public watch page.

import { HttpError } from "./errors.js";
import { ANDROID_VERSION, UA_ANDROID, UA_WEB, fetchWithTimeout } from "./http.js";

export async function playerFromInnertube(videoId) {
  const res = await fetchWithTimeout("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA_ANDROID },
    body: JSON.stringify({
      videoId,
      context: { client: { clientName: "ANDROID", clientVersion: ANDROID_VERSION, androidSdkVersion: 30, hl: "en", gl: "US" } },
    }),
  });
  if (res.status === 429) throw new HttpError(503, "YouTube is rate-limiting requests right now. Please try again in a few minutes.");
  if (!res.ok) return null;
  return res.json();
}

export async function playerFromWatchPage(videoId) {
  const res = await fetchWithTimeout(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
    headers: { "User-Agent": UA_WEB, "Accept-Language": "en-US,en;q=0.9", Cookie: "CONSENT=YES+1" },
  });
  if (!res.ok) return null;
  const html = await res.text();
  const marker = "ytInitialPlayerResponse = ";
  const start = html.indexOf(marker);
  if (start === -1) return null;
  // Walk braces to find the end of the JSON object.
  let depth = 0;
  let i = start + marker.length;
  const begin = i;
  let inString = false;
  for (; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) break;
  }
  try {
    return JSON.parse(html.slice(begin, i + 1));
  } catch {
    return null;
  }
}

export async function getPlayer(videoId) {
  let player = await playerFromInnertube(videoId);
  let tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  if (!tracks?.length) {
    const webPlayer = await playerFromWatchPage(videoId);
    if (webPlayer) player = webPlayer;
    tracks = webPlayer?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  }
  return { player, tracks };
}
