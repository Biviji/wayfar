# Wayfar

Trip planning that starts with your passport: visa and entry rules for your passport, plus
itineraries, companions and travel documents in one place.

## Run it locally

You need Node.js (LTS) and Python 3.12+ with [uv](https://docs.astral.sh/uv/)
(`py -m pip install --user uv` on Windows).

```bash
# once, at the repo root: git hooks (commitlint, lint on commit)
npm install

# backend — http://localhost:8000 (API docs at /docs)
cd backend
uv sync
uv run alembic upgrade head                    # create / update the database (SQLite by default)
uv run python -m app.modules.visa.importer     # load the visa rules from data/wayfar-visa.sqlite
uv run uvicorn app.main:app --port 8000 --reload

# frontend — http://localhost:3100
cd frontend
npm install
npm run dev
```

In development, emails (sign-up codes, reset links) are not sent; read them at
http://localhost:3100/dev/mail.

## Checks

```bash
cd backend  && uv run ruff check . && uv run mypy app && uv run pytest
cd frontend && npm run lint && npm run typecheck && npm test -- --run
cd frontend && npm run test:e2e        # end-to-end; needs both servers running
cd frontend && npm run api:types       # after changing the API: regenerate TypeScript types
```

## Layout

- `frontend/` — Next.js app (App Router, TypeScript, Tailwind, TanStack Query, React Hook Form + Zod)
- `backend/` — FastAPI app (SQLAlchemy 2, Alembic), modules: `auth`, `profile`, `visa`, `mail`
- `data/` — the visa database (`wayfar-visa.sqlite` / `.json`) and the scripts that build it

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (checked by commitlint).
