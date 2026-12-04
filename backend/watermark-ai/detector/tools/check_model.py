"""Evaluate best.pt on your own test images (run on your PC).

    python tools/check_model.py path/to/test-images [--conf 0.15]

For every image it writes to tools/out/:
  NAME_boxes.jpg   detections drawn on the image (red = text, blue = logo)
  NAME_mask.png    the inpainting mask
  NAME_clean.png   the restored image
and prints class names, detection counts and timings, so you can see exactly
which watermarks (center, edges, usernames, repeated) the model misses.
"""
import argparse
import sys
import time
from pathlib import Path

import cv2

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from api import config  # noqa: E402
from api.ml.loader import load_models  # noqa: E402
from api.image.codec import decode_image  # noqa: E402
from api.image.inpaint import inpaint_regions  # noqa: E402
from api.image.masking import build_mask  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder")
    ap.add_argument("--conf", type=float, default=config.CONF_THRESHOLD)
    args = ap.parse_args()
    config.CONF_THRESHOLD = args.conf

    t = time.perf_counter()
    detector, inpainter = load_models()
    print(f"models loaded in {time.perf_counter() - t:.1f}s · classes={detector.names} · inpainter={inpainter.name}")
    if set(detector.names.values()) != {"logo", "text"}:
        print("WARNING: expected classes {0: 'logo', 1: 'text'}")

    out = Path(__file__).parent / "out"
    out.mkdir(exist_ok=True)
    files = [p for p in Path(args.folder).iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}]
    for p in sorted(files):
        img, _ = decode_image(p.read_bytes())
        t = time.perf_counter()
        boxes = detector.detect(img)
        td = time.perf_counter() - t
        vis = img.copy()
        for b in boxes:
            color = (0, 0, 255) if b.label == "text" else (255, 0, 0)
            cv2.rectangle(vis, (b.x1, b.y1), (b.x2, b.y2), color, 2)
            cv2.putText(vis, f"{b.label} {b.conf:.2f}", (b.x1, max(12, b.y1 - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1)
        cv2.imwrite(str(out / f"{p.stem}_boxes.jpg"), vis)
        line = f"{p.name}: {img.shape[1]}x{img.shape[0]} · {len(boxes)} detections · detect {td * 1000:.0f} ms"
        if boxes:
            mask = build_mask(img.shape[:2], boxes)
            cv2.imwrite(str(out / f"{p.stem}_mask.png"), mask)
            t = time.perf_counter()
            clean, regions = inpaint_regions(img, mask, inpainter)
            line += f" · inpaint {regions} region(s) {(time.perf_counter() - t) * 1000:.0f} ms"
            cv2.imwrite(str(out / f"{p.stem}_clean.png"), clean)
        print(line)
    print(f"\nOpen {out} and check every *_boxes.jpg for missed watermarks.")


if __name__ == "__main__":
    main()
