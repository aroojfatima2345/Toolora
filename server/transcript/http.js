// Outgoing requests to YouTube: user agents and a fetch with a timeout.

export const ANDROID_VERSION = "20.10.38";
export const UA_ANDROID = `com.google.android.youtube/${ANDROID_VERSION} (Linux; U; Android 11) gzip`;
export const UA_WEB =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export async function fetchWithTimeout(url, options = {}, ms = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
