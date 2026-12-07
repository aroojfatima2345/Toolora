
import { HttpError } from "./errors.js";
import { fetchWithTimeout } from "./http.js";
import { toRomanUrdu } from "./romanUrdu.js";

const API_BASE = "https://api.supadata.ai/v1";

async function requestSupadata(url, apiKey, timeout = 8000) {
  const response = await fetchWithTimeout(
    url,
    {
      headers: {
        "x-api-key": apiKey,
        Accept: "application/json",
      },
    },
    timeout
  );

  let data = {};

  try {
    data = await response.json();
  } catch {
    // Ignore invalid JSON response.
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new HttpError(503, "Supadata authentication failed. Check the API key.");
    }

    if (response.status === 402) {
      throw new HttpError(503, "Supadata AI transcription is not available on the current plan.");
    }

    if (response.status === 429) {
      throw new HttpError(503, "Supadata rate limit reached. Please try again later.");
    }

    if (response.status === 404 || response.status === 206) {
      throw new HttpError(404, "AI transcription is not available for this video.");
    }

    console.error("[transcript] Supadata HTTP error:", response.status);
    throw new HttpError(503, "Supadata could not generate a transcript.");
  }

  return data;
}

async function getSupadataResult(url, apiKey) {
  // Initial generation request: maximum 8 seconds.
  let data = await requestSupadata(url, apiKey, 8000);

  if (!data.jobId) return data;

  // Polling gets a separate maximum 25-second budget.
  const deadline = Date.now() + 25000;
  const jobUrl = `${API_BASE}/transcript/${encodeURIComponent(data.jobId)}`;

  while (Date.now() < deadline) {
    const remaining = deadline - Date.now();

    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(2000, remaining))
    );

    const timeLeft = deadline - Date.now();

    if (timeLeft <= 0) break;

    data = await requestSupadata(
      jobUrl,
      apiKey,
      Math.min(8000, timeLeft)
    );

    if (data.status === "failed") {
      throw new HttpError(503, "Supadata AI transcription could not be completed.");
    }

    if (data.status === "completed" || data.content) {
      return data.result && !data.content ? data.result : data;
    }
  }

  throw new HttpError(504, "AI transcription is taking too long. Please try again.");
}

function languageName(code) {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
}

export async function getSupadataTranscript(videoId, preferredLang = "auto") {
  const apiKey = process.env.SUPADATA_API_KEY;

  if (!apiKey) {
    throw new HttpError(503, "Supadata API key is not configured.");
  }

  const url = new URL(`${API_BASE}/transcript`);
  url.searchParams.set("url", `https://www.youtube.com/watch?v=${videoId}`);
  url.searchParams.set("mode", "generate");

  if (preferredLang !== "auto") {
    url.searchParams.set("lang", preferredLang === "ur-arab" ? "ur" : preferredLang);
  }

  const response = await getSupadataResult(url.toString(), apiKey);
  const payload = response.result && !response.content ? response.result : response;

  let segments = [];

  if (Array.isArray(payload.content)) {
    segments = payload.content
      .filter((item) => item && typeof item.text === "string" && item.text.trim())
      .map((item) => ({
        start: Number(item.offset || 0) / 1000,
        duration: Number(item.duration || 0) / 1000,
        text: item.text.trim(),
      }));
  } else if (typeof payload.content === "string" && payload.content.trim()) {
    segments = [{ start: 0, duration: 0, text: payload.content.trim() }];
  }

  if (!segments.length) {
    throw new HttpError(404, "Supadata did not return transcript text for this video.");
  }

  const detectedLang =
    payload.lang ||
    payload.content?.[0]?.lang ||
    (preferredLang === "auto" ? "und" : preferredLang);

  const roman = detectedLang === "ur" && preferredLang !== "ur-arab";

  if (roman) {
    segments = segments.map((segment) => ({
      ...segment,
      text: toRomanUrdu(segment.text),
    }));
  }

  const available = new Set(
    Array.isArray(payload.availableLangs)
      ? payload.availableLangs
          .map((item) => typeof item === "string" ? item : item?.lang)
          .filter(Boolean)
      : []
  );

  if (detectedLang !== "und") available.add(detectedLang);

  const availableLanguages = [];

  for (const code of available) {
    if (code === "ur") {
      availableLanguages.push(
        { code: "ur", name: "Urdu (Roman Urdu)", auto: true },
        { code: "ur-Arab", name: "Urdu (Urdu script)", auto: true }
      );
    } else {
      availableLanguages.push({
        code,
        name: languageName(code),
        auto: true,
      });
    }
  }

  return {
    videoId,
    title: "",
    author: "",
    language: roman ? "ur" : detectedLang === "ur" ? "ur-Arab" : detectedLang,
    languageName: roman
      ? "Roman Urdu"
      : detectedLang === "ur"
        ? "Urdu (Urdu script)"
        : languageName(detectedLang),
    isAutoGenerated: true,
    translatedFrom: null,
    script: roman ? "roman" : "original",
    availableLanguages,
    segments,
  };
}
