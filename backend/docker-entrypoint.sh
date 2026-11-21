#!/bin/sh
# Start the API: bring the database schema up to date, refresh the visa rules from the image,
# then serve. Both steps are safe to run on every start.
set -eu

alembic upgrade head
python -m app.modules.visa.importer

# behind the reverse proxy: trust its X-Forwarded-* headers (https, client address)
exec uvicorn app.main:app \
  --host 0.0.0.0 --port 8000 \
  --workers "${WEB_CONCURRENCY:-2}" \
  --proxy-headers --forwarded-allow-ips "*" \
  --no-server-header
