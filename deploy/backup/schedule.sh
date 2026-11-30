#!/bin/sh
# Runs backup.sh every day at BACKUP_AT (HH:MM, in TZ; default 03:00 UTC). A failed backup is
# reported (BACKUP_PING_URL/fail) and tried again the next day; the loop itself keeps going.
set -u

at="${BACKUP_AT:-03:00}"
case "$at" in
  [0-2][0-9]:[0-5][0-9]) ;;
  *) echo "BACKUP_AT must look like 03:00, not '$at'" >&2; exit 1 ;;
esac
echo "Backups run every day at $at ($(date +%Z))"
# PID 1 in the container: stop at once on docker stop (sleep runs in the background for this)
trap 'exit 0' TERM INT

while true; do
  now=$(date +%s)
  next=$(date -d "$(date +%Y-%m-%d) $at:00" +%s)
  [ "$next" -le "$now" ] && next=$((next + 86400))
  echo "Next backup: $(date -d "@$next" '+%Y-%m-%d %H:%M %Z')"
  sleep $((next - now)) &
  wait $!
  backup.sh || echo "Backup failed; trying again tomorrow" >&2
done
