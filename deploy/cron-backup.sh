#!/usr/bin/env bash

# ==============================================================================
# G-COINS Automated Backup Script (Multi-Store Disk-Safe Edition)
# - SQLite DB backup: runs EVERY execution (WAL-safe .backup + integrity_check),
#   30-day rolling retention in /var/backups/gcoins/db/
# - Storage attachments backup: runs automatically on Sundays (or anytime with
#   --include-storage; skip with --db-only), streamed directly via tar without
#   duplicating files into /tmp, retaining the 4 newest archives in
#   /var/backups/gcoins/storage/
#
# Schedule in crontab:
#   0 2 * * * /var/www/gcoins/deploy/cron-backup.sh >> /var/log/gcoins-backup.log 2>&1
# Manual full backup (DB + storage):
#   /var/www/gcoins/deploy/cron-backup.sh --include-storage
# ==============================================================================

set -euo pipefail
umask 077

APP_DIR="/var/www/gcoins"
BACKUP_DIR="/var/backups/gcoins"
DB_BACKUP_DIR="${BACKUP_DIR}/db"
STORAGE_BACKUP_DIR="${BACKUP_DIR}/storage"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
TEMP_DIR="/tmp/gcoins_backup_${TIMESTAMP}"

STORAGE_MODE="auto"
for arg in "$@"; do
    case "${arg}" in
        --include-storage) STORAGE_MODE="always" ;;
        --db-only) STORAGE_MODE="never" ;;
        *)
            echo "ERROR: Unknown option '${arg}'. Supported: --include-storage, --db-only"
            exit 1
            ;;
    esac
done

cleanup() {
    rm -rf "${TEMP_DIR}"
}
trap cleanup EXIT

echo "=========================================================="
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting G-COINS Backup (storage mode: ${STORAGE_MODE})..."
echo "=========================================================="

mkdir -p "${DB_BACKUP_DIR}" "${STORAGE_BACKUP_DIR}" "${TEMP_DIR}"
chmod 700 "${BACKUP_DIR}" "${DB_BACKUP_DIR}" "${STORAGE_BACKUP_DIR}" "${TEMP_DIR}"

# Resolve SQLite database path dynamically from .env (with safe fallback)
DB_FILE="${APP_DIR}/database/database.sqlite"
if [ -f "${APP_DIR}/.env" ]; then
    ENV_DB=$(grep -E '^DB_DATABASE=' "${APP_DIR}/.env" | tail -n 1 | cut -d '=' -f 2- | tr -d '\r' | sed -e 's/^["'\'']//' -e 's/["'\'']$//' || true)
    if [ -n "${ENV_DB}" ]; then
        case "${ENV_DB}" in
            /*) DB_FILE="${ENV_DB}" ;;
            *)  DB_FILE="${APP_DIR}/${ENV_DB}" ;;
        esac
    fi
fi

STORAGE_DIR="${APP_DIR}/storage/app/public"

# 1. Daily Safe SQLite Backup (WAL-safe using sqlite3 .backup API)
if [ -f "${DB_FILE}" ]; then
    echo "Backing up SQLite database (${DB_FILE})..."
    sqlite3 "${DB_FILE}" ".backup '${TEMP_DIR}/database.sqlite'"

    INTEGRITY_CHECK=$(sqlite3 "${TEMP_DIR}/database.sqlite" "PRAGMA integrity_check;")
    if [ "${INTEGRITY_CHECK}" != "ok" ]; then
        echo "ERROR: Backup integrity check failed (${INTEGRITY_CHECK})!"
        exit 1
    fi
    echo "Database backup integrity verified: OK"

    DB_BACKUP_FILE="${DB_BACKUP_DIR}/gcoins_db_${TIMESTAMP}.tar.gz"
    tar -czf "${DB_BACKUP_FILE}" -C "${TEMP_DIR}" database.sqlite
    chmod 600 "${DB_BACKUP_FILE}"

    DB_BACKUP_SIZE=$(du -h "${DB_BACKUP_FILE}" | cut -f1)
    echo "Database backup created: ${DB_BACKUP_FILE} (${DB_BACKUP_SIZE})"
else
    echo "WARNING: SQLite database file not found at ${DB_FILE}!"
fi

# 2. Enforce 30-Day Rolling Retention for Database Backups (and legacy archives)
echo "Purging database backups older than 30 days..."
find "${DB_BACKUP_DIR}" -maxdepth 1 -name "gcoins_db_*.tar.gz" -type f -mtime +30 -exec rm -f {} +
find "${BACKUP_DIR}" -maxdepth 1 -name "gcoins_backup_*.tar.gz" -type f -mtime +30 -exec rm -f {} +

# 3. Weekly (Sunday) or On-Demand Storage Attachments Backup (Streamed Directly)
SHOULD_BACKUP_STORAGE=0
DAY_OF_WEEK=$(date +%u) # 1=Monday .. 7=Sunday
if [ "${STORAGE_MODE}" = "always" ]; then
    SHOULD_BACKUP_STORAGE=1
elif [ "${STORAGE_MODE}" = "auto" ] && [ "${DAY_OF_WEEK}" = "7" ]; then
    SHOULD_BACKUP_STORAGE=1
fi

if [ "${SHOULD_BACKUP_STORAGE}" = "1" ]; then
    if [ -d "${STORAGE_DIR}" ]; then
        STORAGE_BACKUP_FILE="${STORAGE_BACKUP_DIR}/gcoins_storage_${TIMESTAMP}.tar.gz"
        echo "Streaming uploaded attachments directly into ${STORAGE_BACKUP_FILE}..."
        tar -czf "${STORAGE_BACKUP_FILE}" -C "${APP_DIR}/storage/app" public
        chmod 600 "${STORAGE_BACKUP_FILE}"

        STORAGE_BACKUP_SIZE=$(du -h "${STORAGE_BACKUP_FILE}" | cut -f1)
        echo "Storage backup created: ${STORAGE_BACKUP_FILE} (${STORAGE_BACKUP_SIZE})"

        # Keep only the 4 newest storage archives (~1 month of weekly snapshots)
        echo "Retaining 4 newest storage archives..."
        OLD_STORAGE_ARCHIVES=$(find "${STORAGE_BACKUP_DIR}" -maxdepth 1 -name "gcoins_storage_*.tar.gz" -type f -printf '%T@ %p\n' | sort -rn | tail -n +5 | cut -d' ' -f2- || true)
        if [ -n "${OLD_STORAGE_ARCHIVES}" ]; then
            echo "${OLD_STORAGE_ARCHIVES}" | xargs -r rm -f
        fi
    else
        echo "WARNING: Storage directory not found at ${STORAGE_DIR}!"
    fi
else
    echo "Skipping storage attachments backup today (runs automatically every Sunday or with --include-storage)."
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup finished successfully."
echo "=========================================================="
