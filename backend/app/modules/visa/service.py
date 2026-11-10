"""Visa data. For now only the country list; rules come with the visa check screens."""

import json
from functools import lru_cache

from app.core.config import get_settings


@lru_cache
def countries() -> dict[str, str]:
    """ISO-2 code → English name, sorted by name (199 passports/destinations)."""
    data = json.loads(get_settings().visa_data_file.read_text(encoding="utf-8"))
    pairs = {code: c["name"] for code, c in data["countries"].items()}
    return dict(sorted(pairs.items(), key=lambda kv: kv[1]))


def is_country(code: str) -> bool:
    return code in countries()
