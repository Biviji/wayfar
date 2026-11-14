"""Places from our own copy of Foursquare's open places data (FSQ OS Places, Apache 2.0).

`scripts/import_places.py` fills a SQLite file with the countries we need; this module reads
it: text search (FTS5) and "what is in this part of the map" (an R*Tree). Nothing leaves the
server for these, and they cost nothing per search.
"""

import math
import re
import sqlite3
import threading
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
        words = re.findall(r"\w+", q.casefold())
        if not words:
            return []
        # every word, each as the start of a word: "kolola pu" finds "Kolola Pushta"
        match = " ".join(f'{{name category address}} : "{w}"*' for w in words)
        if country:
            match = f'country : "{country.lower()}" AND {match}'
        sql = (
            "SELECT p.*, bm25(place_text, 10.0, 3.0, 1.0, 0.0) AS rank FROM place_text"
            " JOIN place p ON p.rowid = place_text.rowid WHERE place_text MATCH ?"
            " ORDER BY rank LIMIT 300"
        )
        args: list[object] = [match]
        with self._lock:
            rows = self._db.execute(sql, args).fetchall()

        def order(r: sqlite3.Row) -> float:
            # a better match first; among similar ones the nearer (bm25: lower is better)
            far = math.log1p(_km(near, (r["lat"], r["lng"]))) if near else 0.0
            return float(r["rank"]) + 1.5 * far - 0.2 * float(r["score"])

        return [_out(r) for r in sorted(rows, key=order)[:limit]]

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
