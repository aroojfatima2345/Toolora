
// Outgoing requests to YouTube: user agents and a fetch with a timeout.

import { HttpError } from "./errors.js";

export const ANDROID_VERSION = "20.10.38";
export const UA_ANDROID = `com.google.youtube/${ANDROID_VERSION} (Linux; U; Android 11) gzip`;
export const UA_WEB =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export async function fetchWithTimeout(url, options = {}, ms = 9000, deadline = null) {
  const remaining = deadline ? deadline - Date.now() : ms;

  if (remaining <= 0) {
    throw new HttpError(503, "YouTube request time budget exceeded.");
  }

  const timeoutMs = deadline ? Math.min(ms, remaining) : ms;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (deadline && timedOut) {
      throw new HttpError(503, "YouTube request timed out.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
