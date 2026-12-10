"""How Wayfar's emails look. A letter is written once, as a heading and blocks, and comes out
as a designed HTML email and as plain text (for mail apps that don't show HTML).

Mail apps know little CSS: the layout is tables with inline styles, and the few classes are only
for dark mode. The logo travels inside the email (see `_message` in service.py), so it shows
without loading anything from a server.
"""

from dataclasses import dataclass
from html import escape

from app.core.config import get_settings
from app.core.db import utcnow

LOGO_CID = "wayfar-logo"


@dataclass(frozen=True)
class Code:
    """A code to type in, large."""

    value: str


@dataclass(frozen=True)
class Button:
    label: str
    url: str


@dataclass(frozen=True)
class Note:
    """A short title with its text, e.g. why this email came."""

    title: str
    text: str


Block = str | Code | Button | Note


@dataclass(frozen=True)
class Letter:
    heading: str
    blocks: list[Block]
    # the grey line mail apps show next to the subject in the inbox
    preview: str = ""

    def text(self) -> str:
        parts: list[str] = [self.heading]
        for b in self.blocks:
            match b:
                case Code(value):
                    parts.append(value)
                case Button(label, url):
                    parts.append(f"{label}:\n{url}")
                case Note(title, text):
                    parts.append(f"{title}\n{text}")
                case _:
                    parts.append(b)
        parts.append("— Wayfar")
        return "\n\n".join(parts)

    def html(self) -> str:
        site = get_settings().frontend_url
        footer = " &nbsp;|&nbsp; ".join(
            f'<a class="muted" href="{escape(site + path)}" '
            f'style="color:{MUTED};text-decoration:underline">{label}</a>'
            for path, label in (("/help", "Help"), ("/privacy", "Privacy"), ("/terms", "Terms"))
        )
        return _PAGE.format(
            heading=escape(self.heading),
            preview=escape(self.preview),
            blocks="".join(_block(b) for b in self.blocks),
            footer=footer,
            year=utcnow().year,
        )


# docs/DESIGN-TOKENS.md: --accent, --ink, --text-muted, --bg, --border
ACCENT, INK, MUTED, BG, BORDER = "#1E63E9", "#1B1F24", "#5B6470", "#F6F7F9", "#E6E8EC"
FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"


def _p(html: str, style: str = "") -> str:
    return (
        f'<p class="ink" style="margin:0 0 24px;font-size:16px;line-height:25px;color:{INK};'
        f'{style}">{html}</p>'
    )


def _block(b: Block) -> str:
    match b:
        case Code(value):
            return _p(
                escape(value),
                "font-size:34px;line-height:42px;font-weight:700;letter-spacing:6px",
            )
        case Button(label, url):
            href = escape(url)
            return (
                '<table role="presentation" cellpadding="0" cellspacing="0" border="0" '
                f'style="margin:0 0 24px"><tr><td bgcolor="{ACCENT}" style="border-radius:999px">'
                f'<a href="{href}" style="display:inline-block;padding:13px 28px;font-size:16px;'
                f"line-height:22px;font-weight:600;color:#ffffff;text-decoration:none;"
                f'font-family:{FONT}">{escape(label)}</a></td></tr></table>'
                f'<p class="muted" style="margin:0 0 24px;font-size:13px;line-height:20px;'
                f"color:{MUTED}\">If the button doesn't work, open this link:<br>"
                f'<a class="link" href="{href}" style="color:{ACCENT};word-break:break-all">'
                f"{href}</a></p>"
            )
        case Note(title, text):
            return _p(f"<strong>{escape(title)}</strong><br>{escape(text)}")
        case _:
            return _p(escape(b))


_PAGE = (
    """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>{heading}</title>
<style>
:root {{ color-scheme: light dark; }}
@media (prefers-color-scheme: dark) {{
  .page, .card {{ background: #14171B !important; }}
  .card {{ border-color: #14171B !important; }}
  .ink {{ color: #E8EAED !important; }}
  .muted {{ color: #A3ABB6 !important; }}
  .link {{ color: #7FB0FF !important; }}
  .foot {{ background: #1D2126 !important; }}
}}
@media (max-width: 600px) {{
  .outer {{ padding: 0 !important; }}
  .card {{ border: 0 !important; border-radius: 0 !important; }}
  .pad {{ padding-left: 24px !important; padding-right: 24px !important; }}
}}
</style>
</head>
"""
    f'<body class="page" style="margin:0;padding:0;background:{BG};font-family:{FONT}">\n'
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0">{preview}</div>\n'
    '<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" '
    f'border="0" style="background:{BG}"><tr><td class="outer" align="center" '
    'style="padding:32px 16px">\n'
    '<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" '
    f'border="0" style="max-width:560px;background:#ffffff;border:1px solid {BORDER};'
    'border-radius:16px;overflow:hidden">\n'
    '<tr><td class="pad" style="padding:32px 40px 0">'
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'
    f'<td><img src="cid:{LOGO_CID}" width="40" alt="" '
    'style="display:block;width:40px;height:auto;border:0"></td>'
    f'<td class="ink" style="padding-left:10px;font-size:19px;font-weight:700;color:{INK};'
    f'font-family:{FONT}">Wayfar</td></tr></table></td></tr>\n'
    f'<tr><td class="pad" style="padding:36px 40px 16px;font-family:{FONT}">'
    '<h1 class="ink" style="margin:0 0 28px;font-size:30px;line-height:37px;font-weight:700;'
    f'letter-spacing:-0.4px;text-align:center;color:{INK}">{{heading}}</h1>{{blocks}}</td></tr>\n'
    f'<tr><td class="foot pad muted" style="padding:22px 40px;background:{BG};font-size:12px;'
    f'line-height:20px;color:{MUTED};font-family:{FONT}">{{footer}}<br>'
    "This is an automatic message about your use of Wayfar.<br>"
    "&copy; {year} Wayfar</td></tr>\n"
    "</table></td></tr></table></body></html>\n"
)
