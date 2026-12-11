# Wayfar

**Trip planning that starts with your passport.**

Most trip planners assume you can go anywhere. Wayfar starts from the passports you hold: it
tells you whether you need a visa for a destination, how long you may stay and where that rule
comes from, and then keeps the rest of the trip in one place — the day-by-day plan, tickets and
stays, travel documents, companions, and a journal of the trip once you're there.

<p align="center">
  <img src="assets/readme/trip.webp" alt="A trip in Wayfar: the cover photo, dates and the week's schedule" width="100%">
</p>

## Contents

- [A quick tour](#a-quick-tour)
- [What you can do](#what-you-can-do)
- [What isn't built yet](#what-isnt-built-yet)
- [How it fits together](#how-it-fits-together)
- [Run it on your computer](#run-it-on-your-computer)
- [Everyday commands](#everyday-commands)
- [Where things are](#where-things-are)
- [The visa data](#the-visa-data)
- [Keeping documents safe](#keeping-documents-safe)
- [Deploying](#deploying)
- [Contributing](#contributing)

## A quick tour

*Screenshots show the demo travellers (`scripts/seed_demo.py`, `scripts/seed_recaps.py`).*

<table>
  <tr>
    <td width="50%"><img src="assets/readme/landing.webp" alt="The landing page"><br><b>Landing page</b> — what Wayfar is, with a visa check right away.</td>
    <td width="50%"><img src="assets/readme/visa-check.webp" alt="The visa check"><br><b>Visa check</b> — every destination for your passport: visa-free, on arrival, e-visa or visa required.</td>
  </tr>
  <tr>
    <td><img src="assets/readme/my-trips.webp" alt="My trips"><br><b>My trips</b> — upcoming, finished and draft trips, each with its visa result.</td>
    <td><img src="assets/readme/organize.webp" alt="Organize your trip"><br><b>Organize</b> — flights, stays and tickets, plus the entry rule with its official source.</td>
  </tr>
  <tr>
    <td><img src="assets/readme/plan.webp" alt="Build your itinerary"><br><b>Plan</b> — the day by day itinerary, with the route on the map.</td>
    <td><img src="assets/readme/documents.webp" alt="Trip documents"><br><b>Documents</b> — boarding passes, bookings and passport scans, encrypted and deleted after the trip.</td>
  </tr>
  <tr>
    <td><img src="assets/readme/journal.webp" alt="The trip journal"><br><b>Journal</b> — a note and photos for each day; finished trips open here.</td>
    <td><img src="assets/readme/recap.webp" alt="A trip recap"><br><b>Recap</b> — the finished trip for others: route, places, distance and photos.</td>
  </tr>
  <tr>
    <td><img src="assets/readme/feed.webp" alt="The feed"><br><b>Feed</b> — what the travellers you follow share, with likes and comments.</td>
    <td><img src="assets/readme/profile.webp" alt="A traveller's profile"><br><b>Profile</b> — trips, countries and followers; passports and documents are never shown.</td>
  </tr>
</table>

**On a phone**

<p>
  <img src="assets/readme/phone-trip.webp" alt="A trip on a phone" width="32%">
  <img src="assets/readme/phone-visa.webp" alt="The visa check on a phone" width="32%">
  <img src="assets/readme/phone-journal.webp" alt="The journal on a phone" width="32%">
</p>

## What you can do

**Check visas for your passport**
- Pick a destination and see the rule for each of your passports: visa-free, visa on arrival,
  e-visa or visa required, and for how many days.
- Every rule says where it comes from. Checked rules show *"Official source · Checked <date>"*
  with the link; the others are marked unconfirmed with *"Confirm with the embassy"*.
- Browse every destination for your passport (the visa check page).

**Plan a trip**
- Create a trip with a destination and dates; Wayfar checks your stay fits the visa rule.
- **Plan** the trip day by day, with places from the map search.
- **Organize** flights, stays and tickets (attractions, tours, events, transport passes).
- **Documents**: keep passport scans, visas and tickets for the trip (PDF, JPG, PNG).
- **Companions**: invite people by email as editors or viewers.

**During and after the trip**
- **Journal**: a note and photos for each day.
- **Recap**: a summary of the finished trip (days, places, distance, photos) that others can
  like and comment on, depending on the trip's visibility (private, followers or public).
- Finished trips open on the journal; their plan becomes read-only.
- Documents are deleted the day after the trip ends, with an email reminder two days before.

**Profile and people**
- A public profile with your trips and the countries you've visited, and saved destinations.
- Follow other travellers and see what they share in your feed; search travellers and countries.

**Account**
- Sign up with email (verified with a code) or with Google; reset a forgotten password.
- Travel profile: citizenships, passport expiry, date of birth, country of residence.
- Download or delete your account and data from Settings.

## What isn't built yet

These have open issues; their pages either redirect to the trip or aren't linked yet.

| | Issue |
|---|---|
| Packing list, expenses, trip notes, map of the whole trip | #11, #12, #13, #14 |
| Document preview page | #15 |
| Explore places (needs a place catalogue) | #16 |
| Warning when the visa can't be ready before the trip | #10, #20 |
| Easier way to add tickets on Organize | #9 |
| Real email delivery (today emails stay in the app in development) | #8 |
| Achievements, travel stats, year in review | #28, #29 |
| One-command Docker stack, Terraform/Ansible server, automatic deploys, Grafana monitoring | #30–#33 |

## How it fits together

```
browser ──▶ frontend (Next.js) ──/api/*──▶ backend (FastAPI) ──▶ PostgreSQL
                                               │
                                               ├──▶ file storage (uploads, encrypted)
                                               ├──▶ ClamAV (virus scan of uploads)
                                               └──▶ mail outbox ──▶ worker ──▶ email provider
```

- **Frontend** — Next.js (App Router) with TypeScript, TanStack Query for server data, React
  Hook Form + Zod for forms. It holds no business logic and never talks to the database: the
  browser only talks to the frontend, which forwards `/api/*` to the backend (so the login
  cookie stays on one site).
- **Backend** — FastAPI with SQLAlchemy 2 and Alembic migrations. Each area is a module
  (`backend/app/modules/<name>/` with `router.py`, `service.py`, `models.py`, `schemas.py`);
  modules call each other's `service.py`, never each other's tables.
- **Database** — PostgreSQL 17 everywhere: on your computer (Docker), in CI and in production.
- **Worker** — the same backend image running background jobs: sends queued emails, clears
  expired sessions and codes, reminds and deletes documents of finished trips.
- **API types** — the frontend's TypeScript types are generated from the backend's OpenAPI
  schema (`npm run api:types`), never written by hand.

## Run it on your computer

You need **Docker**, **Node.js** (LTS) and **Python 3.12+** with [uv](https://docs.astral.sh/uv/)
(`py -m pip install --user uv` on Windows).

**1. Once, at the repo root** — git hooks (commit message and lint checks) and the database:

```bash
npm install
docker compose up -d        # PostgreSQL 17 on 127.0.0.1:5432
```

**2. Backend** — http://localhost:8000 (interactive API docs at http://localhost:8000/docs)

```bash
cd backend
uv sync                                         # install
uv run alembic upgrade head                     # create / update the tables
uv run python -m app.modules.visa.importer      # load the visa rules
uv run python -m scripts.seed_demo              # optional: demo travellers with trips
uv run uvicorn app.main:app --port 8000 --reload
```

**3. Frontend** — http://localhost:3100 (in a second terminal)

```bash
cd frontend
npm install
npm run dev
```

**4. Log in.** Open **http://localhost:3100** (use `localhost`, not `127.0.0.1`, or the login is
refused) and either use a demo traveller (`lena.weber@example.com`, password `Travel2026!`) or
register. The verification code comes by email once you fill in the `SMTP_*` settings in
`backend/.env` (a Gmail account with an app password will do) and start the worker in a third
terminal: `cd backend && uv run python -m app.worker`. Without them nothing is sent; the API lists
the waiting emails at http://localhost:8000/dev/mail (development only).

**Optional settings.** Copy `backend/.env.example` to `backend/.env` and
`frontend/.env.example` to `frontend/.env.local`. Nothing is required; with a free
[MapTiler](https://cloud.maptiler.com) key in both, maps and place search turn on. Google
sign-in needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

**Good to know**
- Use `127.0.0.1` (not `localhost`) in database URLs: on Windows `localhost` tries IPv6 first
  and each new connection hangs for minutes. The defaults already do.
- `docker compose down` stops Postgres and keeps the data; `docker compose down -v` deletes it.
- "Something went wrong on our side" at login usually means the backend isn't running.
- **Coming from the old SQLite setup?** Your data is in `backend/wayfar.db`. Copy it over:
  ```bash
  cd backend
  DATABASE_URL=sqlite:///./wayfar.db uv run alembic upgrade head   # bring the old file up to date
  uv run alembic upgrade head
  uv run python -m scripts.sqlite_to_postgres wayfar.db             # --replace to overwrite
  ```

## Everyday commands

| What | Command |
|---|---|
| Backend checks | `cd backend && uv run ruff check . && uv run mypy app && uv run pytest` |
| Frontend checks | `cd frontend && npm run lint && npm run typecheck && npm test -- --run` |
| End-to-end tests (both servers running) | `cd frontend && npm run test:e2e` |
| After changing the API: regenerate TypeScript types | `cd frontend && npm run api:types` |
| New database migration | `cd backend && uv run alembic revision --autogenerate -m "what changed"` |
| Refresh the demo travellers | `cd backend && uv run python -m scripts.seed_demo` |

The tests use their own database (`wayfar_test`) and empty it on every run, so they never touch
your data.

## Where things are

| Path | What |
|---|---|
| `frontend/src/app/` | Routes and layouts only (thin pages) |
| `frontend/src/widgets/` | Page-sized pieces that combine features (trip page, app shell, landing…) |
| `frontend/src/features/` | One folder per area: `auth`, `visa`, `trips`, `itinerary`, `documents`, `journal`, `recap`, `profile`, `saved` |
| `frontend/src/shared/` | UI kit, API client and helpers that know nothing about travel |
| `frontend/e2e/` | Playwright end-to-end tests |
| `backend/app/modules/` | `auth`, `account`, `profile`, `people`, `visa`, `trips`, `itinerary`, `bookings`, `documents`, `journal`, `recap`, `saved`, `places`, `mail` |
| `backend/app/core/` | Settings, database, errors, file storage and encryption, upload checks, monitoring |
| `backend/alembic/` | Database migrations |
| `backend/scripts/` | Demo data, OpenAPI export, upload key rotation, SQLite → Postgres copy |
| `data/` | The visa database and the scripts that build it |
| `deploy/` | Production stack (Docker Compose, Caddy, backups) and the free demo setup |
| `docker-compose.yml` | Development services (Postgres) |

Frontend imports only go one way: `app → widgets → features → shared`. Features never import
each other and export only through their `index.ts`.

## The visa data

`data/wayfar-visa.sqlite` (and a `.json` copy) holds **39,601 rules**: every pair of 199
passports and 199 destinations. **22,084** of them are checked against official government
sources and carry the source link and the date checked; the rest come from public datasets and
are shown as unconfirmed. `uv run python -m app.modules.visa.importer` loads it into the app
database; the Docker image does this on every start.

Wayfar never presents an unchecked rule as certain, and every result says *"Final entry
decisions are made by border officials."*

## Keeping documents safe

Passport scans are the most sensitive thing Wayfar stores, so:

- every uploaded file is checked (real type from its content, images re-encoded, PDFs without
  scripts, virus scan with ClamAV) and **encrypted** (AES-256-GCM) before it is stored;
- only the trip's owner can open its documents — not companions, not followers — and they are
  never cached by the browser;
- the encryption key can be changed without losing files (`scripts/rotate_upload_key.py`);
- documents are **deleted the day after the trip ends**.

## Deploying

- **Production** — one server with Docker: [`deploy/README.md`](deploy/README.md) (HTTPS with
  Caddy, Postgres, worker, ClamAV, nightly encrypted backups, uploads in an S3 bucket).
  Every push to `main` builds the Docker images and publishes them to GitHub's container
  registry.
- **Free live demo** — Vercel + Render + Neon, no email and no virus scan:
  [`deploy/DEMO.md`](deploy/DEMO.md).

## Contributing

1. Pick or open an issue.
2. Branch from `main`: `<type>/<issue#>-<scope>-<what>`, e.g. `feat/9-trips-organize-redesign`.
3. Commit in small steps with [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat(trips): …`, `fix(documents): …`); the git hooks check the message and lint your code.
4. Open a pull request that says `Closes #<issue>`. CI runs the checks above; it's squash-merged
   once it passes and is approved.
