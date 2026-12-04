# Toolora Update: Site Audit, Watermark Remover (Image + Video), Transcript Box

Statuses used below: PASS = tested and working · BLOCKED = needs your files, server or info.

## 1. Site audit

Audited all 30 pages: static HTML checks plus a real-browser check at 390 px and 1366 px.

| Check | Result |
|---|---|
| Titles, descriptions, canonical, Open Graph and Twitter tags, one H1, heading order, JSON-LD, sitemap/robots consistency, internal links, image alt text | PASS: 0 issues (the privacy page description was too short and is fixed) |
| JavaScript errors, horizontal overflow, broken images, duplicate tags after page load, "undefined/null/NaN" text | PASS on every page |
| Wrong URLs (for example `/blog/wrong-slug`) caused React hydration error #418 | Fixed: the 404 page now renders fresh, with no errors and `noindex` |
| Security headers | Added `X-Frame-Options` and `Permissions-Policy` in `vercel.json` |
| "Advertisement" label on the blog | BLOCKED: this text does not exist anywhere in the uploaded code. Send the page URL or a screenshot. |

## 2. Watermark Remover: Image and Video tabs

**Frontend** (`src/pages/WatermarkRemover.jsx`):
- two tabs; `/watermark-remover#video` opens the Video tab directly
- drag-and-drop, file type, size, duration and resolution checks
- upload progress
- video progress by phase with "frame X of Y"
- Cancel button
- before/after slider for images; side-by-side players for video
- download and reset
- disclaimer
- mobile layout

**Backend** (Toolora's own API, no third-party services):
- new image endpoints, plus a video job API with queue, cancel, timeout, automatic cleanup and per-IP rate limits
- video pipeline: scans the whole video, tracks still, moving and late-appearing marks, adds a model-free detector for still overlays, repairs every affected frame with anti-flicker reuse, re-checks the result, and keeps the original audio, resolution, frame rate and frame count

Tests (the stand-in detector replaces `best.pt`, which isn't available here):

| Test | Result |
|---|---|
| Backend: 28 tests (12 image, 16 video) | PASS |
| 576×1024, 29.97 fps clip with audio: center mark, moving logo, username **only in the last second**, and a dark mark the model can't see | PASS: removed from all 119 frames |
| Same clip: frame count, fps, duration, audio | PASS: all match the input |
| Same clip: rest of the picture | PASS: unchanged |
| Same clip: flicker | PASS: none |
| Browser: image and video flows on desktop and mobile | PASS: 38/38 (upload, progress, compare, download, cancel, delete, no errors) |
| Your real `best.pt` with LaMa on real watermarked files | BLOCKED: needs your machine (see below) |

**Note on 100% accuracy:** no watermark remover can promise 100% on every file. The pipeline now detects in several ways (model, mirrored copy, whole-video tracking, still-overlay detector) and runs a re-check-and-repair pass. Tiled watermarks that cover the whole picture are still refused, rather than producing a damaged result. Anything still missed after this means `best.pt` needs more training examples of that case (see the README).

## 3. YouTube transcript box

The transcript box (link input, **Get Transcript** button, results, copy, .txt and .srt download) is now one reusable component. It runs on the tool page and inside a new blog guide, `/blog/how-to-get-youtube-transcript`, which is added to the sitemap automatically.

| Test | Result |
|---|---|
| Tool page and guide on desktop, tablet and mobile: 1,500-line transcript, Urdu and Hindi, copy, TXT, SRT, language switch, errors | PASS |
| Live YouTube from this sandbox | BLOCKED: the network is blocked here; test on your machine |

## 4. Installing

1. Unzip over `C:\toolora-free-tools\free-tools`.
2. Backup first: copy `backend\watermark-ai\detector\api\` and `tests\` over `C:\free-tools\watermark-ai\detector\`.
3. Install FFmpeg: `winget install Gyan.FFmpeg`.
4. Run `pip install -r requirements.txt`.
5. Start the API: `uvicorn api.main:app --host 127.0.0.1 --port 8000`.
6. Run `npm run dev` and test both tabs with your own watermarked files.
7. Deploy the API (Hugging Face Space or a VPS). Then set `VITE_WATERMARK_API_URL` in Vercel and redeploy.
