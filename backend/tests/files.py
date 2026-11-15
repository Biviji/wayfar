"""Real files for upload tests (the server opens every file, so fakes are refused)."""

import io

from PIL import Image
from pypdf import PdfWriter
from pypdf.generic import DictionaryObject, NameObject, TextStringObject

GPS_IFD = 0x8825


def jpg(width: int = 64, height: int = 48, *, gps: bool = False, orientation: int = 1) -> bytes:
    im = Image.new("RGB", (width, height), (30, 99, 233))
    exif = Image.Exif()
    exif[0x0112] = orientation  # Orientation
    exif[0x010F] = "Phone maker"  # Make
    if gps:
        exif[GPS_IFD] = {1: "N", 2: (41.0, 41.0, 0.0), 3: "E", 4: (44.0, 48.0, 0.0)}
    out = io.BytesIO()
    im.save(out, "JPEG", exif=exif)
    return out.getvalue()


def png(width: int = 64, height: int = 48) -> bytes:
    out = io.BytesIO()
    Image.new("RGBA", (width, height), (14, 159, 142, 255)).save(out, "PNG")
    return out.getvalue()


def pdf(*, javascript: bool = False, password: str | None = None, pages: int = 1) -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=200, height=200)
    if javascript:
        writer._root_object[NameObject("/OpenAction")] = DictionaryObject(
            {
                NameObject("/S"): NameObject("/JavaScript"),
                NameObject("/JS"): TextStringObject("app.alert(1);"),
            }
        )
    if password:
        writer.encrypt(password)
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def pdf_with_launch() -> bytes:
    """A PDF whose open action launches a program."""
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    writer._root_object[NameObject("/OpenAction")] = DictionaryObject(
        {
            NameObject("/S"): NameObject("/Launch"),
            NameObject("/F"): TextStringObject("calc.exe"),
        }
    )
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()
