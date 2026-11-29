#!/bin/sh
# One backup: dump the database, encrypt it for BACKUP_AGE_RECIPIENT (only the private key,
# kept off the server, can read it), upload it, then delete backups older than BACKUP_KEEP_DAYS.
#   docker compose exec backup backup.sh      # take one now
set -eu
set -o pipefail

: "${BACKUP_AGE_RECIPIENT:?set BACKUP_AGE_RECIPIENT (an age public key, age1…)}"
: "${BACKUP_S3_BUCKET:?set BACKUP_S3_BUCKET}"
keep_days="${BACKUP_KEEP_DAYS:-30}"
prefix="${BACKUP_PREFIX:-postgres}"
endpoint=${BACKUP_S3_ENDPOINT_URL:+--endpoint-url "$BACKUP_S3_ENDPOINT_URL"}

ping() {
  [ -n "${BACKUP_PING_URL:-}" ] || return 0
  curl -fsS -m 10 --retry 3 -o /dev/null "${BACKUP_PING_URL%/}$1" || true
}
fail() {
  echo "Backup failed: $1" >&2
  ping /fail
  exit 1
}
ping /start
name="wayfar-$(date -u +%Y-%m-%dT%H%M%SZ).dump.age"
file="/tmp/$name"
trap 'rm -f "$file"' EXIT

# custom format: compressed, and pg_restore can bring back the whole database or single tables
pg_dump --format=custom --no-owner --no-privileges \
  | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" --output "$file" \
  || fail "pg_dump or age"
# an empty database still makes a dump of a few KB; less means something went wrong
[ "$(wc -c < "$file")" -gt 1024 ] || fail "the dump is suspiciously small"

# shellcheck disable=SC2086
aws $endpoint s3 cp --only-show-errors "$file" "s3://$BACKUP_S3_BUCKET/$prefix/$name" \
  || fail "upload to s3://$BACKUP_S3_BUCKET/$prefix/"
echo "Saved s3://$BACKUP_S3_BUCKET/$prefix/$name ($(wc -c < "$file") bytes)"

# keep the last BACKUP_KEEP_DAYS days; names start with the date, so they sort by age
cutoff="wayfar-$(date -u -d "@$(( $(date +%s) - keep_days * 86400 ))" +%Y-%m-%dT%H%M%SZ)"
# shellcheck disable=SC2086
aws $endpoint s3 ls "s3://$BACKUP_S3_BUCKET/$prefix/" \
  | awk -v cutoff="$cutoff" '$4 ~ /^wayfar-.*\.dump\.age$/ && $4 < cutoff { print $4 }' \
  | while read -r old; do
      # shellcheck disable=SC2086
      aws $endpoint s3 rm --only-show-errors "s3://$BACKUP_S3_BUCKET/$prefix/$old" \
        && echo "Deleted the old backup $old"
    done

ping ""
