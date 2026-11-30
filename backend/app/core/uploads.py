"""Checks every uploaded file before it is kept (trip documents, journal photos).

In order, all on the server, never trusting the file's name or the browser's Content-Type:

1. size: at most MAX_BYTES (the request itself is capped too, see app/core/body_limit.py);
2. type: from the file's first bytes (magic numbers), against the endpoint's allow-list;
3. parse: the file is opened with a real parser —
   - images are decoded (with a pixel limit, so a small file can't expand into gigabytes) and
     saved again: only the pixels are kept, so EXIF metadata (GPS location, camera, owner name)
     and anything hidden after the image is dropped;
   - PDFs are opened and refused if they are password-protected, too long, or have active
     content (JavaScript, launch actions, embedded files, forms that send data);
4. antivirus: ClamAV scans the cleaned file (see `scan`). Without a scanner configured, files
   are accepted only outside production; if the scanner is configured but down, the upload is
   refused (fail closed).

Only a file that passed every step is handed to storage.
"""

import io
import socket
import struct
import time
from collections import deque
from typing import Any

from fastapi import UploadFile
from PIL import Image, ImageOps
from pypdf import PdfReader
from pypdf.generic import ArrayObject, DictionaryObject, IndirectObject, NameObject
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.errors import ApiError

MAX_BYTES = 20 * 1024 * 1024
# a 12,000 × 4,000 panorama is fine; more pixels than this is not a photo anyone needs here
MAX_PIXELS = 50_000_000
MAX_SIDE = 16_000
MAX_PDF_PAGES = 300
MAX_PDF_OBJECTS = 200_000

# what a file starts with, by type: checked on the bytes, never trusted from the name
SIGNATURES: dict[str, tuple[bytes, ...]] = {
    "pdf": (b"%PDF-",),
    "jpg": (b"\xff\xd8\xff",),
    "png": (b"\x89PNG\r\n\x1a\n",),
}
PIL_FORMATS = {"jpg": "JPEG", "png": "PNG"}

# Pillow refuses images over this many pixels (its decompression-bomb guard)
Image.MAX_IMAGE_PIXELS = MAX_PIXELS

UNREADABLE = "We couldn't read this file. It may be damaged; try saving it again."


def sniff(data: bytes) -> str | None:
    """The file's real type (pdf, jpg, png), or None."""
    for kind, starts in SIGNATURES.items():
        if any(data.startswith(s) for s in starts):
            return kind
    return None


# ---------------- images ----------------


def clean_image(data: bytes, kind: str) -> bytes:
    """The image decoded and saved again: same picture, upright, no metadata."""
    try:
        with Image.open(io.BytesIO(data)) as im:
            if im.format != PIL_FORMATS[kind]:
                raise ApiError(415, "file_type", UNREADABLE)
            width, height = im.size
            if width * height > MAX_PIXELS or max(width, height) > MAX_SIDE:
                raise ApiError(
                    413, "image_too_big", "This image is too large. Use one under 50 megapixels."
                )
            im.load()
            # the camera's rotation is applied to the pixels, since the EXIF tag goes
            upright = ImageOps.exif_transpose(im) or im
            icc = im.info.get("icc_profile")  # colours, not personal data
            out = io.BytesIO()
            if kind == "jpg":
                if upright.mode not in ("RGB", "L"):
                    upright = upright.convert("RGB")
                upright.save(out, "JPEG", quality=90, optimize=True, icc_profile=icc)
            else:
                if upright.mode not in ("RGB", "RGBA", "L", "LA", "P"):
                    upright = upright.convert("RGBA")
                upright.save(out, "PNG", icc_profile=icc)
            return out.getvalue()
    except ApiError:
        raise
    except Image.DecompressionBombError as error:
        raise ApiError(
            413, "image_too_big", "This image is too large. Use one under 50 megapixels."
        ) from error
    except (OSError, ValueError, SyntaxError, EOFError) as error:
        raise ApiError(415, "file_unreadable", UNREADABLE) from error


# ---------------- PDFs ----------------

# dictionary keys that make a PDF do something rather than show something
ACTIVE_KEYS = {
    "/JavaScript",
    "/JS",
    "/Launch",
    "/EmbeddedFiles",
    "/EmbeddedFile",
    "/RichMedia",
    "/XFA",
}
# action types (/S) that run code, open programs, send data or open embedded files
ACTIVE_ACTIONS = {
    "/JavaScript",
    "/Launch",
    "/SubmitForm",
    "/ImportData",
    "/GoToE",
    "/RichMediaExecute",
}


def _active_content(root: Any) -> str | None:
    """The first active part of a PDF's object tree, or None. Walks every object reachable from
    the document root once (streams' dictionaries too, without decoding their content)."""
    seen: set[tuple[int, int]] = set()
    stack: list[Any] = [root]
    visited = 0
    while stack:
        obj = stack.pop()
        if isinstance(obj, IndirectObject):
            ref = (obj.idnum, obj.generation)
            if ref in seen:
                continue
            seen.add(ref)
            obj = obj.get_object()
        visited += 1
        if visited > MAX_PDF_OBJECTS:
            return "too_complex"
        if isinstance(obj, DictionaryObject):
            for key, value in obj.items():
                if key in ACTIVE_KEYS:
                    return str(key)
                if key == "/S" and isinstance(value, NameObject) and value in ACTIVE_ACTIONS:
                    return str(value)
                if key != "/Parent":
                    stack.append(value)
        elif isinstance(obj, ArrayObject):
            stack.extend(obj)
    return None


def check_pdf(data: bytes) -> bytes:
    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
        if reader.is_encrypted:
            raise ApiError(
                415,
                "pdf_protected",
                "Password-protected PDFs can't be added. Save a copy without a password.",
            )
        pages = len(reader.pages)
        if pages > MAX_PDF_PAGES:
            raise ApiError(
                413, "pdf_too_long", f"This PDF has over {MAX_PDF_PAGES} pages. Add a shorter one."
            )
        found = _active_content(reader.trailer["/Root"])
    except ApiError:
        raise
    except Exception as error:  # pypdf raises many kinds for broken files
        raise ApiError(415, "file_unreadable", UNREADABLE) from error
    if found:
        raise ApiError(
            415,
            "pdf_active_content",
            "This PDF has scripts, attachments or forms that send data, so it can't be added. "
            "Print it to a new PDF and add that.",
        )
    return data


# ---------------- antivirus ----------------


def scan(data: bytes) -> None:
    """ClamAV (clamd's INSTREAM command over TCP). Refuses infected files; refuses all files
    when a scanner is configured but can't be reached, or when production has none."""
    settings = get_settings()
    if not settings.clamav_host:
        if settings.env == "prod" and not settings.demo_mode:
            raise ApiError(503, "scanner_unavailable", SCANNER_DOWN)
        return
    try:
        with socket.create_connection(
            (settings.clamav_host, settings.clamav_port), timeout=30
        ) as conn:
            conn.sendall(b"zINSTREAM\0")
            for i in range(0, len(data), 64 * 1024):
                chunk = data[i : i + 64 * 1024]
                conn.sendall(struct.pack(">I", len(chunk)) + chunk)
            conn.sendall(struct.pack(">I", 0))
            reply = b""
            while not reply.endswith(b"\0"):
                part = conn.recv(4096)
                if not part:
                    break
                reply += part
    except OSError as error:
        raise ApiError(503, "scanner_unavailable", SCANNER_DOWN) from error
    answer = reply.rstrip(b"\0").decode(errors="replace")
    if answer.endswith("FOUND"):
        raise ApiError(422, "file_infected", "This file looks unsafe, so it wasn't added.")
    if not answer.endswith("OK"):
        raise ApiError(503, "scanner_unavailable", SCANNER_DOWN)


SCANNER_DOWN = "We can't check files for viruses right now, so nothing was added. Try again soon."


# ---------------- the whole check ----------------


def _inspect(data: bytes, kind: str) -> bytes:
    cleaned = check_pdf(data) if kind == "pdf" else clean_image(data, kind)
    scan(cleaned)
    return cleaned


async def read_upload(
    file: UploadFile, allowed: set[str], max_bytes: int = MAX_BYTES
) -> tuple[bytes, str]:
    """The uploaded file, checked and cleaned, and its type; or an error the form can show."""
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        mb = max_bytes // (1024 * 1024)
        raise ApiError(413, "file_too_big", f"That file is over {mb} MB. Choose a smaller one.")
    kind = sniff(data)
    if kind is None or kind not in allowed:
        names = ", ".join(sorted("JPEG" if k == "jpg" else k.upper() for k in allowed))
        raise ApiError(415, "file_type", f"That kind of file can't be added here. Use {names}.")
    # decoding and scanning take a moment: off the event loop
    return await run_in_threadpool(_inspect, data, kind), kind


# ---------------- how often ----------------

# per traveller: a burst of photos is fine, a script uploading all day is not
RATE_WINDOWS = ((60, 40), (3600, 400))
_recent: dict[str, deque[float]] = {}


def check_rate(user_id: str) -> None:
    """Upload rate limit per account (in memory: one server process; Redis before scaling)."""
    now = time.monotonic()
    times = _recent.setdefault(user_id, deque())
    longest = max(w for w, _ in RATE_WINDOWS)
    while times and now - times[0] > longest:
        times.popleft()
    for window, limit in RATE_WINDOWS:
        if sum(1 for t in times if now - t <= window) >= limit:
            raise ApiError(
                429,
                "too_many_uploads",
                "That's a lot of files at once. Wait a minute and try again.",
            )
    times.append(now)


# ---------------- profile photos ----------------

AVATAR_SIDE = 400
AVATAR_MAX_BYTES = 5 * 1024 * 1024
COVER_WIDTH = 1920
COVER_MAX_BYTES = 10 * 1024 * 1024


def cover_image(data: bytes) -> bytes:
    """A checked image as a trip cover: at most 1920 px wide, saved as JPEG (its own shape;
    the page crops it to the banner)."""
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        if im.mode in ("RGBA", "LA", "P"):
            rgba = im.convert("RGBA")
            back = Image.new("RGB", rgba.size, (255, 255, 255))
            back.paste(rgba, mask=rgba.getchannel("A"))
            image = back
        else:
            image = im.convert("RGB")
        if image.width > COVER_WIDTH:
            height = round(image.height * COVER_WIDTH / image.width)
            image = image.resize((COVER_WIDTH, height), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        image.save(out, "JPEG", quality=85, optimize=True)
        return out.getvalue()


def square_avatar(data: bytes) -> bytes:
    """A checked image cropped to its centred square and saved as a 400 px JPEG."""
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        side = min(im.size)
        left, top = (im.width - side) // 2, (im.height - side) // 2
        square = im.crop((left, top, left + side, top + side))
        if square.mode in ("RGBA", "LA", "P"):
            # transparent parts on white, not black
            square = square.convert("RGBA")
            back = Image.new("RGB", square.size, (255, 255, 255))
            back.paste(square, mask=square.getchannel("A"))
            square = back
        elif square.mode != "RGB":
            square = square.convert("RGB")
        square = square.resize((AVATAR_SIDE, AVATAR_SIDE), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        square.save(out, "JPEG", quality=88, optimize=True)
        return out.getvalue()
