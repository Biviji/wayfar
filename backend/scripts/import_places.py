"""Import Foursquare's open places (FSQ OS Places, Apache 2.0) for some countries.

    uv run python -m scripts.import_places AF JP            # the latest release
    uv run python -m scripts.import_places AF --release 2026-10-15

Needs HF_TOKEN in backend/.env: a Hugging Face "Read" token from an account that has accepted
the dataset's terms (huggingface.co/datasets/foursquare/fsq-os-places). Only the countries
asked for are kept: open places that people plan trips around (sights, food, shops, transport,
places to stay, pharmacies and hospitals), not offices or closed ones. Importing a country
again replaces it. The file is data/places.sqlite (not in git).
"""

import argparse
import re
import sqlite3
import sys
from collections.abc import Iterable, Iterator
from datetime import date
from pathlib import Path

import httpx

from app.core.config import get_settings
from app.modules.places.local import SCHEMA

DATASET = "foursquare/fsq-os-places"
COLUMNS = (
    "fsq_place_id, name, latitude, longitude, address, locality, region, country,"
    " fsq_category_labels, website, tel, date_refreshed"
)


def group_of(labels: Iterable[str] | None) -> tuple[str, str | None] | None:
    """The activity group and the most precise category, or None to leave the place out.

    Labels look like "Dining and Drinking > Cafe, Coffee, and Tea House > Café".
    """
    for label in labels or []:
        parts = [p.strip() for p in label.split(">")]
        top, rest, category = parts[0], parts[1:], parts[-1]
        if top == "Dining and Drinking":
            return "food", category
        if top == "Retail":
            return "shop", category
        if top == "Travel and Transportation":
            return ("stay" if "Lodging" in rest else "transport"), category
        if top in ("Landmarks and Outdoors", "Arts and Entertainment"):
            return "sight", category
        if top == "Community and Government" and "Spiritual Center" in rest:
            return "sight", category  # temples, mosques, churches, shrines
        if top == "Health and Medicine" and rest and rest[0] in ("Pharmacy", "Hospital"):
            return "other", category
    return None


def score_of(row: dict[str, object], today: date) -> int:
    """How complete and fresh a record is: these go first where the map is crowded."""
    fresh = row.get("date_refreshed")
    recent = 0
    if isinstance(fresh, date):
        recent = 2 if (today - fresh).days < 730 else 0
    return recent + sum(1 for k in ("address", "website", "tel") if row.get(k))


def address_of(row: dict[str, object]) -> str:
    parts = [row.get("address"), row.get("locality"), row.get("region")]
    seen: list[str] = []
    for p in parts:
        if isinstance(p, str) and p.strip() and p.strip() not in seen:
            seen.append(p.strip())
    return ", ".join(seen)


def latest_release(token: str) -> str:
    res = httpx.get(
        f"https://huggingface.co/api/datasets/{DATASET}/tree/main/release",
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
    )
    if res.status_code in (401, 403):
        sys.exit(
            "Hugging Face refused the token. Accept the dataset's terms on "
            f"huggingface.co/datasets/{DATASET} with that account, and check HF_TOKEN."
        )
    res.raise_for_status()
    found = [m.group(1) for e in res.json() if (m := re.search(r"dt=([\d-]+)$", e["path"]))]
    if not found:
        sys.exit("No releases found in the dataset.")
    return max(found)


def rows_from(source: str, countries: list[str], token: str | None) -> Iterator[dict[str, object]]:
    """The open, located places of these countries from the parquet files at `source`."""
    import duckdb  # only the import needs it (a dev dependency)

    con = duckdb.connect()
    if source.startswith("hf://"):
        con.execute("INSTALL httpfs; LOAD httpfs;")
        con.execute("CREATE SECRET hf (TYPE huggingface, TOKEN ?)", [token])
    cur = con.execute(
        f"SELECT {COLUMNS} FROM read_parquet(?)"  # noqa: S608 (COLUMNS is ours; values are bound)
        " WHERE country IN (SELECT unnest(?)) AND date_closed IS NULL"
        " AND (unresolved_flags IS NULL OR len(unresolved_flags) = 0)"
        " AND name IS NOT NULL AND latitude IS NOT NULL AND longitude IS NOT NULL",
        [source, countries],
    )
    names = [d[0] for d in cur.description]
    while batch := cur.fetchmany(10_000):
        for values in batch:
            yield dict(zip(names, values, strict=True))


def import_countries(
    db: Path, countries: list[str], rows: Iterable[dict[str, object]], release: str
) -> dict[str, int]:
    """Replace these countries' places in `db` with `rows`; how many each country got."""
    db.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(db)
    con.executescript(SCHEMA)
    today = date.today()
    counts = dict.fromkeys(countries, 0)
    with con:
        for c in countries:
            # the old import of this country goes (its text and map index too)
            con.execute(
                "INSERT INTO place_text(place_text, rowid, name, category, address)"
                " SELECT 'delete', rowid, name, category, address FROM place WHERE country = ?",
                [c],
            )
            con.execute(
                "DELETE FROM place_where WHERE id IN (SELECT rowid FROM place WHERE country = ?)",
                [c],
            )
            con.execute("DELETE FROM place WHERE country = ?", [c])
        for row in rows:
            kind = group_of(row.get("fsq_category_labels"))  # type: ignore[arg-type]
            country = str(row["country"]).upper()
            if kind is None or country not in counts:
                continue
            lat, lng = float(row["latitude"]), float(row["longitude"])  # type: ignore[arg-type]
            if not (-90 <= lat <= 90 and -180 <= lng <= 180):
                continue
            values = (
                str(row["fsq_place_id"]),
                str(row["name"]).strip()[:200],
                lat,
                lng,
                address_of(row),
                country,
                kind[1],
                kind[0],
                score_of(row, today),
            )
            cur = con.execute(
                "INSERT OR REPLACE INTO place (id, name, lat, lng, address, country, category,"
                " grp, score) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                values,
            )
            rowid = cur.lastrowid
            con.execute(
                "INSERT INTO place_text (rowid, name, category, address) VALUES (?, ?, ?, ?)",
                (rowid, values[1], values[6], values[4]),
            )
            con.execute(
                "INSERT INTO place_where VALUES (?, ?, ?, ?, ?)", (rowid, lat, lat, lng, lng)
            )
            counts[country] += 1
        for c, n in counts.items():
            con.execute("INSERT OR REPLACE INTO imported VALUES (?, ?, ?)", (c, release, n))
    con.execute("PRAGMA optimize")
    con.close()
    return counts


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("countries", nargs="+", help="ISO codes, e.g. AF JP")
    parser.add_argument("--release", help="e.g. 2026-10-15 (default: the latest)")
    args = parser.parse_args()
    countries = sorted({c.upper() for c in args.countries})
    if any(not re.fullmatch(r"[A-Z]{2}", c) for c in countries):
        sys.exit("Countries are two-letter ISO codes, e.g. AF JP.")
    settings = get_settings()
    token = settings.hf_token
    if not token:
        sys.exit("Set HF_TOKEN in backend/.env first (see this script's notes).")
    release = args.release or latest_release(token)
    source = f"hf://datasets/{DATASET}/release/dt={release}/places/parquet/*.parquet"
    print(f"Release {release}: reading {', '.join(countries)} (a few minutes: it scans the world)")
    counts = import_countries(
        settings.places_db_file, countries, rows_from(source, countries, token), release
    )
    for c, n in counts.items():
        print(f"{c}: {n:,} places")
    print(f"Saved to {settings.places_db_file}. Restart the backend to use them.")


if __name__ == "__main__":
    main()
