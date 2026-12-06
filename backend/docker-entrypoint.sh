#!/bin/sh
# Start the API: bring the database schema up to date, refresh the visa rules from the image,
# then serve. Both steps are safe to run on every start.
set -eu

# the background worker (emails, housekeeping): the API's start has migrated the database
if [ "${1:-}" = "worker" ]; then
  exec python -m app.worker
fi

alembic upgrade head
python -m app.modules.visa.importer
# a live demo (deploy/DEMO.md): the demo accounts are made afresh on every start
case "${DEMO_MODE:-}" in
  # no worker runs in the demo: the hourly clean-up (finished trips' documents too) runs here
  1 | true | True | TRUE) python -m scripts.seed_demo && python -c "from app.worker import housekeeping; housekeeping()" ;;
esac

# behind the reverse proxy: trust its X-Forwarded-* headers (https, client address)
exec uvicorn app.main:app \
  --host 0.0.0.0 --port "${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-2}" \
  --proxy-headers --forwarded-allow-ips "*" \
  --no-server-header
