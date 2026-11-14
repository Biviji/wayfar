"""Places from our own copy of Foursquare's open places data (FSQ OS Places, Apache 2.0).

`scripts/import_places.py` fills a SQLite file with the countries we need; this module reads
it: text search (FTS5) and "what is in this part of the map" (an R*Tree). Nothing leaves the
server for these, and they cost nothing per search.
"""

import math
import re
import sqlite3
import threading
import unicodedata
from functools import lru_cache
from pathlib import Path

from app.core.config import get_settings
from app.modules.places.schemas import Group, PlaceOut

SCHEMA = """
CREATE TABLE IF NOT EXISTS place (
  rowid INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,      -- Foursquare's place id
  name TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  address TEXT NOT NULL,        -- "Kabul, Kabul Province" (street, town, region; what is known)
  country TEXT NOT NULL,        -- ISO code, upper case
  category TEXT,                -- the most precise one: "Café", "Historic Site"
  grp TEXT NOT NULL,            -- sight | food | shop | transport | stay | other
  score INTEGER NOT NULL        -- how complete and fresh the record is (shown first when crowded)
);
CREATE INDEX IF NOT EXISTS place_country ON place (country);
-- the country is indexed too, so a search in one country never wades through the world's
-- matches; prefixes of 2 and 3 letters are indexed so "ca", "caf" are quick
CREATE VIRTUAL TABLE IF NOT EXISTS place_text USING fts5(
  name, category, address, country, content='place', content_rowid='rowid',
  prefix='2 3', tokenize="unicode61 remove_diacritics 2"
);
CREATE VIRTUAL TABLE IF NOT EXISTS place_where USING rtree(id, min_lat, max_lat, min_lng, max_lng);
CREATE TABLE IF NOT EXISTS imported (country TEXT PRIMARY KEY, release TEXT, places INTEGER);
"""

# a map view wider than this (degrees) shows too much to list: zoom in first
MAX_SPAN = 0.6
# a search near a point looks this far around it first (~15 km), at up to this many places
NEAR_DEGREES = 0.14
NEAR_CANDIDATES = 60_000
# then up to this many matches from the whole country
WIDE_CANDIDATES = 400


def _plain(text: str) -> str:
    """Lower case without accents: "Café" → "cafe"."""
    return "".join(
        c for c in unicodedata.normalize("NFKD", text.casefold()) if not unicodedata.combining(c)
    )


def _matches(row: sqlite3.Row, words: list[str]) -> bool:
    """Every word starts a word of the place's name, kind or address."""
    text = re.findall(r"\w+", _plain(f"{row['name']} {row['category'] or ''} {row['address']}"))
    return all(any(t.startswith(w) for t in text) for w in words)


def _km(a: tuple[float, float], b: tuple[float, float]) -> float:
    k = math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * k) * 111.0


def _out(row: sqlite3.Row) -> PlaceOut:
    return PlaceOut(
        id=f"fsq.{row['id']}"[:100],
        name=row["name"],
        address=row["address"],
        lat=row["lat"],
        lng=row["lng"],
        kind=row["category"],
        group=row["grp"],
    )


class LocalPlaces:
    def __init__(self, path: Path) -> None:
        # read only; one connection shared by the server's threads, one at a time
        self._db = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True, check_same_thread=False)
        self._db.row_factory = sqlite3.Row
        self._lock = threading.Lock()

    def countries(self) -> set[str]:
        with self._lock:
            return {r[0] for r in self._db.execute("SELECT country FROM imported")}

    def search(
        self, q: str, country: str | None, near: tuple[float, float] | None, limit: int = 10
    ) -> list[PlaceOut]:
        """Places whose name, kind or address has words starting with each word of `q`: the
        nearest good matches around `near` first, then from the rest of the country."""
        words = re.findall(r"\w+", _plain(q))
        if not words:
            return []
        found: dict[str, sqlite3.Row] = {}
        if near:
            # around the map's middle first: a quick look at the places in a box, no index
            for row in self._near(near, NEAR_DEGREES):
                if _matches(row, words):
                    found[row["id"]] = row
        if len(found) < limit:
            # then the whole country, through the text index; the first matches are enough
            # (ranking every match of "ca" in a country of millions is what made it slow)
            match = " ".join(f'{{name category address}} : "{w}"*' for w in words)
            if country:
                match = f'country : "{country.lower()}" AND {match}'
            with self._lock:
                rows = self._db.execute(
                    "SELECT p.* FROM place_text JOIN place p ON p.rowid = place_text.rowid"
                    " WHERE place_text MATCH ? LIMIT ?",
                    [match, WIDE_CANDIDATES],
                ).fetchall()
            for row in rows:
                found.setdefault(row["id"], row)

        def order(r: sqlite3.Row) -> tuple[int, float, int]:
            # the words in the name before only in the kind or address, then the nearer
            in_name = all(
                any(t.startswith(w) for t in re.findall(r"\w+", _plain(r["name"]))) for w in words
            )
            far = _km(near, (r["lat"], r["lng"])) if near else 0.0
            return (0 if in_name else 1, round(far, 1), -int(r["score"]))

        return [_out(r) for r in sorted(found.values(), key=order)[:limit]]

    def _near(self, at: tuple[float, float], degrees: float) -> list[sqlite3.Row]:
        lat, lng = at
        with self._lock:
            return self._db.execute(
                "SELECT p.* FROM place_where w JOIN place p ON p.rowid = w.id"
                " WHERE w.min_lat <= ? AND w.max_lat >= ? AND w.min_lng <= ? AND w.max_lng >= ?"
                " LIMIT ?",
                [lat + degrees, lat - degrees, lng + degrees, lng - degrees, NEAR_CANDIDATES],
            ).fetchall()

    def around(
        self,
        box: tuple[float, float, float, float],
        groups: set[Group] | None = None,
        limit: int = 300,
    ) -> list[PlaceOut]:
        """Places in the box (west, south, east, north), the most complete records first."""
        west, south, east, north = box
        if east - west > MAX_SPAN or north - south > MAX_SPAN:
            return []
        sql = (
            "SELECT p.* FROM place_where w JOIN place p ON p.rowid = w.id"
            " WHERE w.min_lat <= ? AND w.max_lat >= ? AND w.min_lng <= ? AND w.max_lng >= ?"
        )
        args: list[object] = [north, south, east, west]
        if groups:
            sql += f" AND p.grp IN ({','.join('?' * len(groups))})"
            args.extend(sorted(groups))
        sql += " ORDER BY p.score DESC, p.rowid LIMIT ?"
        args.append(limit)
        with self._lock:
            return [_out(r) for r in self._db.execute(sql, args)]


@lru_cache(maxsize=1)
def _open(path: Path) -> LocalPlaces:
    return LocalPlaces(path)


def get_local() -> LocalPlaces | None:
    """Our places, or None until some country has been imported (tests swap in their own)."""
    path = get_settings().places_db_file
    return _open(path) if path.is_file() else None
