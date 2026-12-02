#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/virtual_office_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
: "${DATABASE_URL:?DATABASE_URL wajib diisi}"

pg_dump "${DATABASE_URL}" | gzip > "${OUT_FILE}"
find "${BACKUP_DIR}" -type f -name "virtual_office_*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete

echo "Backup tersimpan di ${OUT_FILE}"
