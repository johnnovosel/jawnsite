#!/bin/sh
# Nightly database dump, keeping the last 14 days.
set -eu
umask 077
cd "$(dirname "$0")"
mkdir -p backups
out="backups/books-$(date +%F).sql.gz"
docker compose exec -T postgres pg_dump --clean --if-exists -U books -d books </dev/null > backups/tmp.sql
gzip -c backups/tmp.sql > "$out"
rm backups/tmp.sql
find backups -name 'books-*.sql.gz' -mtime +14 -delete
