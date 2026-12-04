"""Image endpoints (and the old /api/detect, /api/remove-watermark names)."""
from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool

from .. import config
from ..errors import InvalidImage, MaskTooLarge, NoWatermarkFound
from ..image import run_detect, run_remove
from ..security import rate_limit
from ..state import STATE
from ..uploads import read_image

router = APIRouter()


async def _detect(request: Request, file: UploadFile):
    rate_limit(request, "image", config.RATE_LIMIT_IMAGES * 2)
    data = await read_image(request, file)
    async with STATE["sem"]:
        try:
            return await run_in_threadpool(run_detect, STATE["detector"], data)
        except InvalidImage as exc:
            raise HTTPException(400, str(exc)) from None


async def _remove(request: Request, file: UploadFile):
    rate_limit(request, "image", config.RATE_LIMIT_IMAGES)
    data = await read_image(request, file)
    async with STATE["sem"]:
        try:
            result = await run_in_threadpool(run_remove, STATE["detector"], STATE["inpainter"], data)
        except InvalidImage as exc:
            raise HTTPException(400, str(exc)) from None
        except NoWatermarkFound:
            raise HTTPException(422, "No watermark was detected in this image.") from None
        except MaskTooLarge:
            raise HTTPException(
                422, "The detected watermark covers most of the image, so it can't be removed cleanly."
            ) from None
    return Response(
        result.png,
        media_type="image/png",
        headers={
            "X-Processing-Ms": str(result.timings_ms["total"]),
            "X-Regions": str(result.regions),
            "X-Detections": str(len(result.boxes)),
            "X-Passes": str(result.passes),
            "Cache-Control": "no-store",
        },
    )


@router.post("/api/watermark/image/detect")
async def image_detect(request: Request, file: UploadFile = File(...)):
    return await _detect(request, file)


@router.post("/api/watermark/image")
async def image_remove(request: Request, file: UploadFile = File(...)):
    return await _remove(request, file)


# Old endpoint names (kept so older frontends keep working).
router.add_api_route("/api/detect", image_detect, methods=["POST"], include_in_schema=False)
router.add_api_route("/api/remove-watermark", image_remove, methods=["POST"], include_in_schema=False)
