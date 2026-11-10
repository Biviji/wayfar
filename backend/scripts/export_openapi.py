"""Write the OpenAPI schema for the frontend type generator (npm run api:types)."""

import json
from pathlib import Path

from app.main import create_app

OUT = Path(__file__).resolve().parents[2] / "frontend" / "src" / "shared" / "api" / "openapi.json"

if __name__ == "__main__":
    OUT.write_text(json.dumps(create_app().openapi(), indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT}")
