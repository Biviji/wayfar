# Running Wayfar in production

One machine with Docker runs everything except the uploaded files, which live in an
S3-compatible bucket elsewhere (so a lost or rebuilt server never takes passports and photos
with it).

| Service | What it is | Open to the internet |
|---|---|---|
| `caddy` | HTTPS (Let's Encrypt), security headers, forwards to the website | 80, 443 |
| `frontend` | Next.js website; forwards `/api/*` to the backend | no |
| `backend` | FastAPI; on every start runs the migrations and refreshes the visa rules | no |
| `postgres` | the database | no |
| `clamav` | scans every upload (the backend refuses uploads without it) | no |

## First time

1. A server with Docker (2 CPU / 4 GB RAM is enough to start; ClamAV alone needs ~1.5 GB).
2. Point the domain's DNS `A`/`AAAA` records (and `www`) at the server.
3. Create a **private** bucket and an access key limited to it (R2, Hetzner Object Storage or AWS S3).
4. On the server:
   ```sh
   git clone <repo> /srv/wayfar && cd /srv/wayfar/deploy
   cp .env.example .env    # fill it in; keep UPLOAD_KEY in your password manager too
   docker login ghcr.io    # a token with read:packages, if the images are private
   docker compose up -d --wait
   ```
   The first start waits for ClamAV to load its virus database (a few minutes).
5. Open `https://<DOMAIN>` and register.

## Updates

Every push to `main` and every `v*` tag publishes new images (`.github/workflows/images.yml`).
On the server:
```sh
cd /srv/wayfar/deploy && git pull
docker compose pull && docker compose up -d --wait
```
Once the host is chosen, the `deploy` job in that workflow does this over SSH on release tags
(it is switched off until then).

## Try it on your own computer

```sh
docker build -f backend/Dockerfile -t wayfar-backend:local .
docker build -t wayfar-frontend:local frontend
cd deploy && cp .env.example .env   # DOMAIN=localhost, S3_ENDPOINT_URL=http://s3:8333, any keys
docker compose --profile local-s3 up -d --wait
```
Caddy serves `https://localhost` with its own local certificate.

## Monitoring

**Error reports (Sentry).** Without a DSN nothing is sent. To turn them on:

1. Make a Sentry account in the **EU region** (so the reports stay in the EU; the privacy
   policy should name Sentry as a processor) and two projects: *wayfar-api* (Python, FastAPI) and *wayfar-web* (Next.js). The free
   plan is enough to start. GlitchTip (self-hosted or hosted) takes the same DSNs.
2. In each project, turn on *Settings → Security & Privacy → Data Scrubber* and *Prevent
   Storing of IP Addresses*. The app already sends no personal data; this is the second lock.
3. `.env`: `SENTRY_DSN_BACKEND` and `SENTRY_DSN_FRONTEND` (the website's server).
4. GitHub, *Settings → Secrets and variables → Actions → Variables*: `SENTRY_DSN_FRONTEND`
   again. The browser's copy is baked into the image, so the next image build picks it up.

What a report holds: the error, its stack trace (code only), the page or API route with tokens
cut out, the browser, and the release (the commit). Never the traveller, their IP, cookies,
form or request contents, or variables' values: see `backend/app/core/monitoring.py` and
`frontend/src/shared/lib/monitoring.ts`, both with tests. The browser sends its reports to
`/monitoring` on this site, which passes them on, so Sentry doesn't see visitors' addresses.

**Uptime.** A check from outside, so it also catches the whole server being down. With
[UptimeRobot](https://uptimerobot.com) or [Better Stack](https://betterstack.com) (both have a
free plan), check every 5 minutes:

| URL | Expect | It means |
|---|---|---|
| `https://<DOMAIN>/api/health/ready` | 200 | Caddy, the website, the API and the database all answer |
| `https://<DOMAIN>/` | 200 | the home page renders |

`/health/ready` answers 503 when the API can't reach the database. Alert by email and
on your phone. Both services can also host a public status page: put its address in the
GitHub variable `STATUS_URL`, and the error pages link to it ("Service status").

## Not covered yet

- Real email delivery: emails are kept in the database's outbox until SMTP is configured.
- Backups of Postgres (e.g. a nightly `pg_dump` to the bucket) and bucket versioning.
- The imported places database (18 GB, optional): build it into the `places` volume with
  `backend/scripts/import_places.py`; without it, MapTiler answers place searches.
