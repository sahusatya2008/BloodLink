#!/usr/bin/env bash
# Restore a compressed BLOODLINK database backup. DESTRUCTIVE.
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: $0 <backup-file.sql.gz>" >&2
  exit 1
fi

: "${POSTGRES_DB:?POSTGRES_DB is required}"
: "${POSTGRES_USER:?POSTGRES_USER is required}"

echo "This will replace all data in $POSTGRES_DB. Press Ctrl-C to cancel."
read -r -p "Type YES to continue: " confirm
[ "$confirm" = "YES" ] || { echo "Aborted."; exit 1; }

gunzip -c "$1" | psql -h "${PGHOST:-localhost}" -p "${PGPORT:-5432}" -U "$POSTGRES_USER" -d "$POSTGRES_DB" --set ON_ERROR_STOP=on
echo "Restore complete. Run migrations to ensure schema is current."
