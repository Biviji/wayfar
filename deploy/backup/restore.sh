#!/bin/sh
# Bring the database back from a backup. Replaces what is in it now.
#   restore.sh                 # list the backups
#   restore.sh latest          # restore the newest one
#   restore.sh wayfar-2026-…   # restore that one
# Needs the age private key at /run/backup-key.txt (see deploy/README.md, "Restore").
set -eu

: "${BACKUP_S3_BUCKET:?set BACKUP_S3_BUCKET}"
prefix="${BACKUP_PREFIX:-postgres}"
key="${BACKUP_KEY_FILE:-/run/backup-key.txt}"
endpoint=${BACKUP_S3_ENDPOINT_URL:+--endpoint-url "$BACKUP_S3_ENDPOINT_URL"}

list() {
  # shellcheck disable=SC2086
  aws $endpoint s3 ls "s3://$BACKUP_S3_BUCKET/$prefix/" \
    | awk '$4 ~ /^wayfar-.*\.dump\.age$/ { print $4 }' | sort
}

if [ $# -eq 0 ]; then
  list
  exit 0
fi
name="$1"
[ "$name" = latest ] && name=$(list | tail -n 1)
[ -n "$name" ] || { echo "There are no backups in s3://$BACKUP_S3_BUCKET/$prefix/" >&2; exit 1; }
[ -r "$key" ] || { echo "The private key isn't at $key" >&2; exit 1; }

file="/tmp/$name"
trap 'rm -f "$file" "$file.dump"' EXIT
# shellcheck disable=SC2086
aws $endpoint s3 cp --only-show-errors "s3://$BACKUP_S3_BUCKET/$prefix/$name" "$file"
age --decrypt --identity "$key" --output "$file.dump" "$file"

echo "Restoring $name into $PGDATABASE on $PGHOST…"
pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction \
  --dbname "$PGDATABASE" "$file.dump"
echo "Done. Restart the backend: docker compose restart backend"
