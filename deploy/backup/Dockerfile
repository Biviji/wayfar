# Nightly database backups: pg_dump → encrypted with age → an S3-compatible bucket.
#   docker build -t wayfar-backup deploy/backup
# The same Postgres major version as the database, so pg_dump and pg_restore match it.
FROM postgres:17-alpine
RUN apk add --no-cache age aws-cli curl tzdata
COPY --chmod=755 backup.sh restore.sh schedule.sh /usr/local/bin/
USER postgres
WORKDIR /tmp
CMD ["schedule.sh"]
