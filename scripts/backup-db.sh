#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y-%m-%d_%H-%M)"
FILE="$BACKUP_DIR/oromia_learning_$STAMP.sql.gz"

pg_dump "${DATABASE_URL:?Set DATABASE_URL first}" | gzip > "$FILE"
echo "Backup saved: $FILE"
