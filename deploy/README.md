# Running Wayfar in production

One machine with Docker runs everything except the uploaded files, which live in an
S3-compatible bucket elsewhere (so a lost or rebuilt server never takes passports and photos
with it).

| Service | What it is | Open to the internet |
|---|---|---|
| `caddy` | HTTPS (Let's Encrypt), security headers, forwards to the website | 80, 443 |
| `frontend` | Next.js website; forwards `/api/*` to the backend | no |
| `backend` | FastAPI; on every start runs the migrations and refreshes the visa rules | no |
| `worker` | the backend image again: sends the queued emails, clears out expired sessions and codes | no |
| `postgres` | the database | no |
| `clamav` | scans every upload (the backend refuses uploads without it) | no |
| `backup` | dumps the database every night, encrypted, to a bucket | no |

## First time

1. A server with Docker (2 CPU / 4 GB RAM is enough to start; ClamAV alone needs ~1.5 GB).
2. Point the domain's DNS `A`/`AAAA` records (and `www`) at the server.
3. Create a **private** bucket and an access key limited to it (R2, Hetzner Object Storage or AWS S3).
   Better also a second bucket for the backups, with its own key (see [Backups](#backups)).
4. Set up sending email for the domain (see [Email](#email)).
5. On your own computer, make the backup key: `age-keygen -o wayfar-backup-key.txt`. Put the
   file in your password manager; only its public line (`age1…`) goes in `.env`.
6. On the server:
   ```sh
   git clone <repo> /srv/wayfar && cd /srv/wayfar/deploy
   cp .env.example .env    # fill it in; keep UPLOAD_KEY in your password manager too
   docker login ghcr.io    # a token with read:packages, if the images are private
   docker compose up -d --wait
   ```
   The first start waits for ClamAV to load its virus database (a few minutes).
7. Open `https://<DOMAIN>` and register: the verification code should arrive within seconds.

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
docker build -t wayfar-backup:local deploy/backup
cd deploy && cp .env.example .env   # DOMAIN=localhost, S3_ENDPOINT_URL=http://s3:8333, any keys
docker compose --profile local-s3 up -d --wait
```
Caddy serves `https://localhost` with its own local certificate.

## Email

The API never talks to the mail provider itself: it queues each email in the database with
the change that caused it, and the `worker` sends it within a couple of seconds (retrying for
about four hours if the provider is down). Once sent, the text is deleted (codes and reset
links aren't kept); who was sent which subject is kept 30 days for support questions.

With [Resend](https://resend.com) (free up to 3,000 emails a month):

1. *Domains → Add domain*: your `DOMAIN`, region **EU (Ireland)**. Add the DNS records it
   shows (SPF and DKIM; the DMARC record it suggests too) and wait until it says *Verified*.
2. *API keys → Create*: permission *Sending access*, limited to that domain.
3. `.env`: `SMTP_PASSWORD=<the key>` and `MAIL_FROM=Wayfar <hello@DOMAIN>`. The other
   `SMTP_*` lines are already right for Resend. Another provider works the same way: give its
   SMTP host, port (465 with `ssl`, or 587 with `starttls`), username and password.
4. Check: `docker compose logs worker` shows `worker started`; register, and the code arrives.
   An email that couldn't be sent is logged with its id (never the address) as
   `mail … not sent`, and reported to Sentry if it gave up.

The worker refuses to start in production without `SMTP_HOST`, so a missing setting shows
up straight away instead of as sign-ups that never get their code.

## Backups

**The database.** Every night at `BACKUP_AT` the `backup` service runs `pg_dump`, encrypts the
dump with the age public key `BACKUP_AGE_RECIPIENT` and uploads it to
`s3://$BACKUP_S3_BUCKET/postgres/wayfar-<date>.dump.age`. Backups older than `BACKUP_KEEP_DAYS`
(30) are deleted. The server can write backups but can't read them: only the private key in
your password manager can. Lose that key and the backups are useless.

- **Use a separate bucket and key** (`BACKUP_S3_*`). The website's key can delete files, so
  with one shared key a break-in could also wipe the backups.
- **Get told when a night is missed.** Make a check at [healthchecks.io](https://healthchecks.io)
  (period 1 day, grace 2 hours) and put its URL in `BACKUP_PING_URL`. Each run calls `/start`,
  then the URL itself on success or `/fail`; no call at all also alerts you.
- **Take one now:** `docker compose exec backup backup.sh`.
- **Deleted accounts** stay in the backups until those age out (30 days). The privacy policy
  has to say so.

**Restore** (it replaces what's in the database now):

```sh
cd /srv/wayfar/deploy
docker compose exec backup restore.sh             # list the backups
nano backup-key.txt                               # paste the private key, just for the restore
docker compose stop backend frontend
docker compose run --rm -v ./backup-key.txt:/run/backup-key.txt:ro backup restore.sh latest
shred -u backup-key.txt
docker compose start backend frontend             # the backend migrates an older dump up
```

Instead of `latest`, give a name from the list. Try a restore once after setting up and again
every few months: a backup you haven't restored isn't a backup yet.

**Uploaded files.** They are encrypted with `UPLOAD_KEY`, so keep that key in the password
manager too: a bucket without it can't be read. Turn on **object versioning** for the uploads
bucket, so a file deleted or overwritten by mistake can be brought back, with a rule that
removes old versions after 30 days (like the database backups, so deleted accounts' files are
really gone after that). On AWS S3, Hetzner and most S3 stores (add `--endpoint-url` outside AWS):

```sh
aws s3api put-bucket-versioning --bucket "$S3_BUCKET" --versioning-configuration Status=Enabled
aws s3api put-bucket-lifecycle-configuration --bucket "$S3_BUCKET" --lifecycle-configuration \
  '{"Rules":[{"ID":"old-versions","Status":"Enabled","Filter":{},
    "NoncurrentVersionExpiration":{"NoncurrentDays":30},
    "Expiration":{"ExpiredObjectDeleteMarker":true}}]}'
```

If your provider has no versioning (check Cloudflare R2's current docs), copy the bucket every
night to a second one instead, e.g. with `rclone sync --backup-dir`.

**The upload key.** Without `UPLOAD_KEY`, every stored file (documents, journal photos, covers,
profile photos) is unreadable, backups included. Keep it in two places that don't depend on
this server: your password manager, and a printed or offline copy. Never put it next to the
backups it unlocks (not in the backup bucket, not in the database dump). Each stored file names
the key it was made with, so a missing or wrong key shows up in the logs as
`needs an encryption key that isn't configured`, and travellers see "can't be opened right now".

Change the key when it may have leaked, when someone who knew it leaves, or once a year:

1. Make a new key (the command in `.env.example`) and save it in the password manager.
2. `.env`: put the new key in `UPLOAD_KEY` and the old one in `UPLOAD_KEYS_OLD`
   (several old keys: separate them with commas). `docker compose up -d`. Nothing stops
   working: old files are read with the old key, new files use the new one.
3. `docker compose exec api python -m scripts.rotate_upload_key` re-encrypts every file with the
   new key. Safe to stop and run again; it ends with `0 left` when it's done.
4. Remove `UPLOAD_KEYS_OLD` from `.env` and `docker compose up -d` again. Keep the old key in
   the password manager until the bucket's old versions (30 days) and older backups are gone.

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

- The imported places database (18 GB, optional): build it into the `places` volume with
  `backend/scripts/import_places.py`; without it, MapTiler answers place searches.
