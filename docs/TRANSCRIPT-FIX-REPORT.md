# YouTube Transcript Generator: Fix and Test Report (4 Dec 2026)

## 1. Errors found and their causes

| # | Error | Root cause |
|---|---|---|
| 1 | `YoutubeTranscript.jsx:79 Cannot read properties of undefined (reading 'map')` | `vite dev` has no `/api` functions (only Vercel does). A request to `/api/transcript` got **`api/transcript.js` back as a plain JavaScript file with HTTP 200**. `res.json()` failed, the old `.catch(() => ({}))` turned that into `{}`, and because `res.ok` was true the page stored `{}` as a successful transcript. That left `data.segments` undefined, and `.map()` crashed the whole page. |
| 2 | Any non-JSON or wrong-shape 200 response (proxy page, misconfigured `VITE_TRANSCRIPT_API_URL`) caused the same crash | The page never checked the response's content type or shape before using it. |
| 3 | The language dropdown could load the wrong video | It re-read the URL input, so editing the input and then changing the language fetched a different video. |
| 4 | A private video showed "age-restricted / bot check" | YouTube returns `LOGIN_REQUIRED` for both cases. The `reason` field was never checked. |
| 5 | No cancellation or timeout | Older requests could overwrite newer ones, and a request still running after the user left the page could still update it. |
| 6 | Copy failed on non-HTTPS origins (for example, testing on a phone over the LAN) | It used only `navigator.clipboard`, which needs a secure context. |
| 7 | No error boundary | One component error blanked the entire site. |

## 2. Files changed

- `vite.config.js`: a dev-only plugin that runs `api/transcript.js` at `/api/transcript` under `npm run dev`, using Vite's own `ssrLoadModule`. No new dependency. Production on Vercel is unchanged.
- `src/pages/YoutubeTranscript.jsx`:
  - checks the content type and response shape (`isTranscriptPayload`) before saving data
  - maps errors by HTTP status
  - adds AbortController cancellation, a 30-second timeout and a "Try again" button for temporary errors
  - blocks duplicate submits
  - fixes the language switch
  - adds a clipboard fallback
  - adds `.srt` download
  - safe file names
  - `dir="auto"` so Urdu and other right-to-left text displays correctly
- `src/lib/youtube.js`: adds `isTranscriptPayload`, `toSrt` and `transcriptFileName`.
- `api/transcript.js`: private and members-only videos now get their own message, and tracks with no `baseUrl` are ignored.
- `src/components/ErrorBoundary.jsx` (new) and `src/App.jsx`: wraps the public pages and resets on navigation.
- `src/index.css`: transcript line layout, wrapping of long words, and mobile height.
- `tests/transcript.test.mjs`: 7 new tests (17 in total).

## 3. Test results

| Area | Status | Notes |
|---|---|---|
| Root-cause reproduction (JS file returned with 200) | PASS | The page now shows an error message instead of crashing (browser test). |
| URL formats (watch, youtu.be, shorts, embed, live, extra query parameters, m.youtube) | PASS | 10 valid and 6 invalid cases (unit test). |
| Invalid URL | PASS | Rejected before any request is sent. |
| API logic: manual and auto captions, language choice, XML fallback, no captions, unavailable, private, login/bot check, rate limit, 405 | PASS | Simulated YouTube responses. |
| Urdu and Hindi text (API and display) | PASS | Simulated data, checked in the browser. |
| Long transcript (1,500 lines) | PASS | Renders and scrolls without breaking the layout. |
| Copy | PASS | Clipboard holds all 1,500 lines. "Copied ✓" appears only after the copy succeeds. |
| TXT download | PASS | Title, link and every line included. Safe file name. |
| SRT download | PASS | 1,500 valid cues with no overlaps. Times in `HH:MM:SS,mmm` format. |
| Timestamps on/off, language switch, duplicate submit, network, 404 and 503 errors | PASS | Browser tests. |
| Desktop 1366 px / tablet 820 px / mobile 390 px | PASS | No horizontal overflow and no JavaScript errors. |
| `npm run check` (lint, tests, build, prerender) | PASS | |
| **Real YouTube videos (live extraction)** | **BLOCKED** | The test sandbox cannot reach youtube.com or toolora.click. Must be run on your machine; see section 4. |

## 4. To verify on your machine

1. Run `npm run dev` and open `/youtube-transcript-generator`.
2. Test:
   - a captioned video (English, Urdu, Hindi)
   - a Short
   - a video with no captions
   - a private link
3. The local API calls YouTube from your own IP. On Vercel it calls from Vercel's IPs.

## 5. Remaining limitations

- YouTube sometimes rate-limits or bot-checks cloud IP ranges, including Vercel's. The tool then shows a clear 503 message with "Try again". Fixing this for good needs a residential proxy or a paid transcript API.
- The tool reads only captions that YouTube already has. It does not transcribe audio.
- The backend makes a single request per transcript, so the page shows one honest "fetching" state rather than invented step-by-step progress.
