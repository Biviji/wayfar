"""Copies a local SQLite database (the old development default, backend/wayfar.db) into the
Postgres database in DATABASE_URL, so local accounts, trips and journals survive the move.

    docker compose up -d                       # at the repo root
    uv run alembic upgrade head                # the empty Postgres gets the tables
    uv run python -m scripts.sqlite_to_postgres [path/to/wayfar.db] [--replace]

Postgres must be at the latest migration and the SQLite file should be too (`alembic upgrade
head` with DATABASE_URL=sqlite:///./wayfar.db), so both have the same columns; columns the
models don't know are left out. The target must be empty unless --replace is given, which
empties it first. Uploaded files stay where they are (backend/uploads); only rows are copied.
"""

import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from sqlalchemy import Table, create_engine, func, insert, inspect, select, text
from sqlalchemy.engine import Connection

from app.core.db import engine as target
from app.models import Base

BATCH = 1000


def _utc(row: dict[str, Any]) -> dict[str, Any]:
    """SQLite gives back naive datetimes; they were written as UTC."""
    return {
        k: v.replace(tzinfo=UTC) if isinstance(v, datetime) and v.tzinfo is None else v
        for k, v in row.items()
    }


def _copy(src: Connection, dst: Connection, table: Table, have: set[str]) -> int:
    cols = [c for c in table.columns if c.name in have]
    n = 0
    rows = src.execute(select(*cols)).mappings()
    while batch := rows.fetchmany(BATCH):
        dst.execute(insert(table), [_utc(dict(r)) for r in batch])
        n += len(batch)
    return n


def main(argv: list[str]) -> int:
    replace = "--replace" in argv
    paths = [a for a in argv if not a.startswith("--")]
    path = Path(paths[0] if paths else "wayfar.db")
    if target.dialect.name != "postgresql":
        print("DATABASE_URL must point at Postgres (the target).")
        return 2
    if not path.is_file():
        print(f"{path} not found.")
        return 2

    source = create_engine(f"sqlite:///{path}")
    tables = Base.metadata.sorted_tables  # parents before children
    src_tables = set(inspect(source).get_table_names())
    with source.connect() as src, target.begin() as dst:
        filled = [t.name for t in tables if dst.scalar(select(func.count()).select_from(t))]
        if filled and not replace:
            some = ", ".join(filled[:5])
            print(f"Postgres already has data ({some}…); add --replace to empty it.")
            return 1
        if replace:
            names = ", ".join(f'"{t.name}"' for t in tables)
            dst.execute(text(f"TRUNCATE {names} CASCADE"))
        for table in tables:
            if table.name not in src_tables:
                print(f"  {table.name}: not in {path.name}, skipped")
                continue
            have = {c["name"] for c in inspect(source).get_columns(table.name)}
            print(f"  {table.name}: {_copy(src, dst, table, have)}")
    print("Done. Uploaded files weren't touched; they keep working with the same keys.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
