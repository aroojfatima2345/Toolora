# Toolora Watermark Remover API (FastAPI · YOLO · SimpleLama · FFmpeg)

Toolora's own API. No third-party services: everything runs on your server.

Same stack and start command as before:

```bash
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

## Setup (Windows, in `C:\free-tools\watermark-ai\detector`)

```bash
python -m venv .venv && .venv\Scripts\activate
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
copy <your trained model> best.pt          # classes: 0 = logo, 1 = text
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Check: http://127.0.0.1:8000/health should show `"classes": {"0": "logo", "1": "text"}` and `"inpainter": "simple-lama"`.

**Back up your old `api/` folder before copying this one over it.**

## Evaluate the model on your own images

```bash
python tools/check_model.py C:\path\to\test-images
```

Writes `tools/out/*_boxes.jpg` (what was detected), `*_mask.png` and `*_clean.png`, and prints timings.
Use it with images that have center watermarks, edge watermarks, usernames and repeated/tiled marks.
If something is never boxed, the model needs more training examples of that case (see below); lowering
`CONF_THRESHOLD` (default 0.15) helps only for faint detections the model already half-sees.

## What changed vs 6.0.0

| Problem | Fix |
|---|---|
| ~47 s per 576×1024 image; "1379 frames @ 29 fps" | One detection pass + one LaMa call per merged region, on a crop resized to ≤768 px. Models load once at startup. |
| Watermarks near edges / small usernames missed | Lower default confidence (0.15), `imgsz=1024`, plus overlapping-tile detection for large images. |
| Traces left around text | Class-aware mask padding (text 12 %, logo 8 %, min 6 px) + dilation; nearby boxes merged. |
| Rest of photo altered | Only masked pixels are pasted back (feathered); everything else is bit-identical. Dimensions and PNG alpha preserved. |
| Frontend 4 MB vs backend 10 MB | Both 10 MB (`MAX_UPLOAD_MB`). |
| Internal errors shown to users | Generic messages; details only in server logs. No temp files are written. |
| Concurrent requests | Async queue (`MAX_CONCURRENT_JOBS=1`) around the shared models — safe on CPU. |

## Code layout

Each file does one job. The entry point is still `api.main:app`.

```
api/
  main.py            app setup: startup/shutdown, CORS, error handler, routers
  config.py          every setting (env vars)
  state.py           shared objects created at startup (models, job manager)
  errors.py          error types (messages are safe to show users)
  security.py        client IP + per-IP rate limit
  uploads.py         image/video upload checks; videos streamed to disk
  routes/            HTTP endpoints, one file per area
    health.py  image.py  video.py
  ml/                AI models
    boxes.py         detection box, NMS, tiling
    detector.py      YOLO detector (+ mirrored pass, tiles)
    inpainters.py    LaMa and OpenCV inpainters
    loader.py        loads the models once
    lock.py          model lock (image + video share the models)
  image/             image pipeline
    codec.py         decode upload / encode PNG
    masking.py       boxes → mask → regions
    inpaint.py       repair regions on crops, feathered paste
    service.py       run_detect, run_remove (with verify pass)
  video/             video pipeline
    probe.py         ffprobe + upload limits
    frames.py        ffmpeg frame reader / H.264 writer with audio
    regions.py       regions over time + linking detections
    static_overlay.py  model-free still-overlay detector
    masks.py         mask for one frame
    processor.py     analyse → repair → verify → encode
  jobs/              background video jobs
    models.py        job record + progress labels
    manager.py       queue, cancel, timeout, cleanup
tests/
  conftest.py  fakes.py  video_fixtures.py
  test_image_api.py  test_video_pipeline.py  test_video_api.py
tools/check_model.py   try best.pt on your own images
```

## Version 7: image and video

| Endpoint | What it does |
|---|---|
| `POST /api/watermark/image` | Removes watermarks from one image and returns a lossless PNG at the original size. |
| `POST /api/watermark/image/detect` | Returns the detected boxes. |
| `POST /api/watermark/video` | Starts a background job and returns `202 {job_id}`. Accepts MP4, MOV, WebM or AVI. |
| `GET /api/watermark/jobs/{id}` | Job status, phase, overall %, and frames done out of the total. |
| `GET /api/watermark/jobs/{id}/result[?download=1]` | The finished MP4. |
| `DELETE /api/watermark/jobs/{id}` | Cancels the job and deletes its files. |

The old `/api/detect` and `/api/remove-watermark` paths still work.

**FFmpeg is required for video.** On Windows: `winget install Gyan.FFmpeg`, then reopen the terminal. The Dockerfile installs it.

### Image changes

- Detection runs a second time on a mirrored copy of the image.
- After removal the result is scanned again (`MAX_PASSES=2`), and any remaining traces are repaired.

### Video pipeline (`api/video/`)

This fixes the earlier case where a center watermark and a username near the end were left visible.

1. **Scan the whole video.** The video is streamed with ffmpeg and YOLO runs on 6 frames per second across the entire clip (`VIDEO_SAMPLE_FPS`).
2. **Link detections over time.**
   - A still mark becomes one region covering every frame it is visible.
   - Moving or jumping marks are covered between samples.
   - If the model misses a mark in a single sample, the gap is still covered.
3. **Model-free check for still overlays.** Overlays that stay still while the picture moves are found from persistent edges in 3-second windows. This catches text the model was never trained on, including text that only appears near the end.
4. **Repair every affected frame.** When the surroundings haven't changed, the previous fill is reused or blended in, which stops flicker and saves time.
5. **Verify and repair.** The output is scanned again and any leftovers are repaired.
6. **Encode.** H.264 at the original resolution, frame rate and frame count. The original audio is copied as-is, or converted to AAC only when MP4 can't hold it.

Jobs run in a queue (`MAX_VIDEO_JOBS=1`) and can be cancelled. Each job has its own temp folder, which is deleted on cancel or error, and 30 minutes after finishing (`RESULT_TTL_SECONDS`). Uploads are streamed to disk and never held in RAM. Rate limits per IP: `RATE_LIMIT_IMAGES`, `RATE_LIMIT_VIDEOS`.

**Speed.** On CPU, LaMa takes roughly 0.3 to 1 second per repaired frame, so a 1-minute 30 fps clip with a watermark in every frame can take 10 minutes or more. Repeated backgrounds are reused, which helps a lot. A GPU (CUDA) is used automatically when present and is about 10× faster. Use a GPU server for heavy video traffic.

**Limits.** Defaults are 200 MB, 180 seconds and 1080p (`MAX_VIDEO_MB`, `MAX_VIDEO_SECONDS`, `MAX_VIDEO_SIDE`).

## Settings (env vars)

`MODEL_PATH`, `CONF_THRESHOLD`, `DETECT_IMGSZ`, `TILE_THRESHOLD`, `PAD_TEXT`, `PAD_LOGO`, `INPAINT_MAX_SIDE`,
`MAX_UPLOAD_MB`, `ALLOWED_ORIGINS` (comma separated), `TORCH_THREADS`, `MAX_CONCURRENT_JOBS` — see `api/config.py`.

## Tests

```bash
pip install -r requirements-dev.txt
pytest -q          # 28 tests (12 image + 16 video incl. a real encoded 576x1024 clip), fake detector, no torch/best.pt needed
```

## Deploying (needed before the public site can use it)

The website cannot call a FastAPI server running on your PC. Options, cheapest first:

1. **Hugging Face Spaces (free CPU)** — create a *Docker* Space, upload this folder + `best.pt`,
   add `app_port: 8000` to the Space README header. Free tier: 2 vCPU / 16 GB RAM, sleeps when idle
   (first request after sleep is slow). Good for launch.
2. **Oracle Cloud Always Free ARM VM** — free, more setup (Docker + Caddy for HTTPS).
3. **Paid VPS / Render / Railway** with ≥2 GB RAM — roughly the price of a small instance per month;
   cost depends on RAM (torch + LaMa need ~1.5–2 GB) and traffic. 512 MB free tiers are too small.

Then set `VITE_WATERMARK_API_URL=https://your-backend-url` in Vercel and redeploy. The page becomes
indexable and is added to the sitemap automatically.

## Improving detection (only if check_model.py shows misses)

Add 100–300 labelled examples of each missed case (center text, corner usernames, tiled marks) to your
YOLO dataset, then fine-tune from the current weights:

```bash
yolo detect train model=best.pt data=data.yaml imgsz=1024 epochs=50
```
