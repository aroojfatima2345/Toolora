
// Fetch YouTube's player data for a video (it lists the caption tracks).
// Tries the Android player API first, then the public watch page.

import { HttpError } from "./errors.js";
import { ANDROID_VERSION, UA_ANDROID, UA_WEB, fetchWithTimeout } from "./http.js";

export async function playerFromInnertube(videoId, deadline = null) {
  const res = await fetchWithTimeout(
    "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": UA_ANDROID },
      body: JSON.stringify({
        videoId,
        context: {
          client: {
            clientName: "ANDROID",
            clientVersion: ANDROID_VERSION,
            androidSdkVersion: 30,
            hl: "en",
            gl: "US",
          },
        },
      }),
    },
    9000,
    deadline
  );

  console.info("[transcript] Innertube HTTP status:", res.status);

  if (res.status === 429) {
    throw new HttpError(
      503,
      "YouTube is rate-limiting requests right now. Please try again in a few minutes."
    );
  }

  if (!res.ok) return null;

  return res.json();
}

export async function playerFromWatchPage(videoId, deadline = null) {
  const res = await fetchWithTimeout(
    `https://www.youtube.com/watch?v=${videoId}&hl=en`,
    {
      headers: {
        "User-Agent": UA_WEB,
        "Accept-Language": "en-US,en;q=0.9",
        Cookie: "CONSENT=YES+1",
      },
    },
    9000,
    deadline
  );

  console.info("[transcript] Watch page HTTP status:", res.status);

  if (!res.ok) return null;

  const html = await res.text();
  const marker = "ytInitialPlayerResponse = ";
  const start = html.indexOf(marker);

  if (start === -1) {
    console.info("[transcript] Watch page player data marker not found.");
    return null;
  }

  let depth = 0;
  let i = start + marker.length;
  const begin = i;
  let inString = false;

  for (; i < html.length; i++) {
    const ch = html[i];

    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}" && --depth === 0) {
      break;
    }
  }

  try {
    return JSON.parse(html.slice(begin, i + 1));
  } catch {
    console.info("[transcript] Watch page player JSON parsing failed.");
    return null;
  }
}

export async function getPlayer(videoId, deadline = null) {
  let player = await playerFromInnertube(videoId, deadline);
  let tracks =
    player?.captions?.playerCaptionsTracklistRenderer?.captionTracks;

  console.info(
    "[transcript] Innertube player status:",
    player?.playabilityStatus?.status || "NO_PLAYER"
  );
  console.info("[transcript] Innertube caption tracks:", tracks?.length || 0);

  if (!tracks?.length) {
    const webPlayer = await playerFromWatchPage(videoId, deadline);

    if (webPlayer) player = webPlayer;

    tracks =
      webPlayer?.captions?.playerCaptionsTracklistRenderer?.captionTracks;

    console.info(
      "[transcript] Watch page player status:",
      webPlayer?.playabilityStatus?.status || "NO_PLAYER"
    );
    console.info("[transcript] Watch page caption tracks:", tracks?.length || 0);
  }

  return { player, tracks };
}
