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

## Not covered yet

- Real email delivery: emails are kept in the database's outbox until SMTP is configured.
- Backups of Postgres (e.g. a nightly `pg_dump` to the bucket) and bucket versioning.
- Error monitoring (Sentry) and uptime checks.
- The imported places database (18 GB, optional): build it into the `places` volume with
  `backend/scripts/import_places.py`; without it, MapTiler answers place searches.
