# security.py
"""
Access control and upload limits of the AI service.

Only the Express backend may call this service: every request except /health
must carry the shared secret in X-Internal-Secret.
"""

import hmac
import io
import os

from fastapi import HTTPException, UploadFile
from PIL import Image
from starlette.responses import JSONResponse

MB = 1024 * 1024
MAX_IMAGE_BYTES = 10 * MB
MAX_VIDEO_BYTES = 50 * MB
# Two card sides + the video, plus the multipart envelope
MAX_BODY_BYTES = 2 * MAX_IMAGE_BYTES + MAX_VIDEO_BYTES + 1 * MB
MAX_IMAGE_SIDE = 4096
IMAGE_FORMATS = ("JPEG", "PNG", "WEBP")

MIN_SECRET_LENGTH = 32


def load_secret(env: str) -> str:
    """The shared secret; refuses to start without a strong one (except in tests)."""
    secret = os.environ.get("AI_INTERNAL_SECRET", "")
    if env != "test" and len(secret) < MIN_SECRET_LENGTH:
        raise RuntimeError(
            f"AI_INTERNAL_SECRET must be set to at least {MIN_SECRET_LENGTH} characters "
            "(same value as in the backend)"
        )
    return secret


class InternalGate:
    """
    ASGI middleware: checks the secret, then bounds the body size — before
    anything is parsed or buffered, chunked uploads included.
    """

    def __init__(self, app, secret: str, max_body: int = MAX_BODY_BYTES):
        self.app = app
        self.secret = secret.encode()
        self.max_body = max_body

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"] == "/health":
            return await self.app(scope, receive, send)

        headers = dict(scope["headers"])
        if not hmac.compare_digest(headers.get(b"x-internal-secret", b""), self.secret):
            return await JSONResponse({"detail": "Forbidden"}, status_code=403)(scope, receive, send)

        length = headers.get(b"content-length", b"0")
        if not length.isdigit() or int(length) > self.max_body:
            return await JSONResponse({"detail": "Payload too large"}, status_code=413)(scope, receive, send)

        received = 0

        async def limited_receive():
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > self.max_body:
                raise HTTPException(status_code=413, detail="Payload too large")
            return message

        return await self.app(scope, limited_receive, send)


def _read_limited(upload: UploadFile, limit: int) -> bytes:
    data = upload.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail={
            "code": "FILE_TOO_LARGE", "message": "Fichier trop volumineux"
        })
    return data


def read_image(upload: UploadFile) -> bytes:
    """Bytes of an uploaded image, after checking its size and its header."""
    data = _read_limited(upload, MAX_IMAGE_BYTES)
    try:
        # Lazy: only the header is parsed, no pixel is decoded
        with Image.open(io.BytesIO(data), formats=IMAGE_FORMATS) as img:
            width, height = img.size
    except Exception:
        raise HTTPException(status_code=422, detail={
            "code": "INVALID_IMAGE", "message": "Image illisible"
        })
    if width > MAX_IMAGE_SIDE or height > MAX_IMAGE_SIDE:
        raise HTTPException(status_code=413, detail={
            "code": "IMAGE_TOO_LARGE", "message": f"Image trop grande ({MAX_IMAGE_SIDE}x{MAX_IMAGE_SIDE} maximum)"
        })
    return data


def copy_video(upload: UploadFile, target) -> None:
    """Copy an uploaded video to an open file, chunk by chunk, up to the limit."""
    copied = 0
    while chunk := upload.file.read(MB):
        copied += len(chunk)
        if copied > MAX_VIDEO_BYTES:
            raise HTTPException(status_code=413, detail={
                "code": "FILE_TOO_LARGE", "message": "Vidéo trop volumineuse"
            })
        target.write(chunk)
