# Wayfar

Trip planning that starts with your passport: visa and entry rules for your passport, plus
itineraries, companions and travel documents in one place.

## Run it locally

You need Docker, Node.js (LTS) and Python 3.12+ with [uv](https://docs.astral.sh/uv/)
(`py -m pip install --user uv` on Windows).

```bash
# once, at the repo root: git hooks (commitlint, lint on commit)
npm install

# the database: PostgreSQL 17 on 127.0.0.1:5432 (wayfar, plus wayfar_test for pytest)
docker compose up -d

# backend — http://localhost:8000 (API docs at /docs)
cd backend
uv sync
uv run alembic upgrade head                    # create / update the tables
uv run python -m app.modules.visa.importer     # load the visa rules from data/wayfar-visa.sqlite
uv run uvicorn app.main:app --port 8000 --reload

# frontend — http://localhost:3100
cd frontend
npm install
npm run dev
```

Use `127.0.0.1`, not `localhost`, in database URLs: on Windows `localhost` tries IPv6 first and
each new connection hangs for minutes. `docker compose down` stops Postgres and keeps the data
(`down -v` deletes it).

**Coming from SQLite?** Wayfar used to keep local data in `backend/wayfar.db`. To bring those
accounts and trips over, bring the old file to the latest migration and copy it:

```bash
cd backend
DATABASE_URL=sqlite:///./wayfar.db uv run alembic upgrade head
uv run alembic upgrade head
uv run python -m scripts.sqlite_to_postgres wayfar.db    # --replace to overwrite what's there
```

Or start fresh with demo travellers: `uv run python -m scripts.seed_demo`.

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
- `backend/` — FastAPI app (SQLAlchemy 2, Alembic, PostgreSQL), modules: `auth`, `account`, `profile`,
  `people`, `visa`, `trips`, `itinerary`, `bookings`, `documents`, `journal`, `recap`, `saved`,
  `places`, `mail`
- `docker-compose.yml` — development services (Postgres); production is in `deploy/`
- `data/` — the visa database (`wayfar-visa.sqlite` / `.json`) and the scripts that build it

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (checked by commitlint).
