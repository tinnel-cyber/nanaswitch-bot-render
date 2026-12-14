#!/usr/bin/env bash
# ==============================================================================
# Point 25 : Sauvegarde quotidienne chiffrée AES-256 (PostgreSQL + Fichiers)
#            avec stockage hors serveur principal (S3 / Cloudflare R2)
# ==============================================================================
set -euo pipefail

: "${SUPABASE_DB_URL:?SUPABASE_DB_URL est requis (ex: postgresql://postgres:...@db.<ref>.supabase.co:5432/postgres)}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY est requis (secret fort >= 32 caractères)}"

BACKUP_DIR="${BACKUP_DIR:-/tmp/nanasore_backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${BACKUP_DIR}/nanasore_db_${STAMP}.sql.gz"
ENC_FILE="${DUMP_FILE}.enc"
CHECKSUM_FILE="${ENC_FILE}.sha256"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

echo "[BACKUP] Démarrage dump PostgreSQL (${STAMP})..."
pg_dump --no-owner --no-acl --clean --if-exists "${SUPABASE_DB_URL}" | gzip -9 > "${DUMP_FILE}"

echo "[BACKUP] Chiffrement AES-256-CBC (PBKDF2 SHA-256)..."
openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -md sha256 -salt \
  -in "${DUMP_FILE}" \
  -out "${ENC_FILE}" \
  -pass env:BACKUP_ENCRYPTION_KEY

rm -f "${DUMP_FILE}"
sha256sum "${ENC_FILE}" > "${CHECKSUM_FILE}"
chmod 600 "${ENC_FILE}" "${CHECKSUM_FILE}"

# Upload hors serveur vers S3 / Cloudflare R2 si BACKUP_S3_URI est configuré
if [[ -n "${BACKUP_S3_URI:-}" ]]; then
  echo "[BACKUP] Upload hors serveur vers ${BACKUP_S3_URI}..."
  EXTRA_ARGS=()
  if [[ -n "${BACKUP_S3_ENDPOINT:-}" ]]; then
    EXTRA_ARGS+=(--endpoint-url "${BACKUP_S3_ENDPOINT}")
  fi
  aws s3 cp "${ENC_FILE}" "${BACKUP_S3_URI%/}/$(basename "${ENC_FILE}")" "${EXTRA_ARGS[@]}"
  aws s3 cp "${CHECKSUM_FILE}" "${BACKUP_S3_URI%/}/$(basename "${CHECKSUM_FILE}")" "${EXTRA_ARGS[@]}"
  echo "[BACKUP] Upload hors serveur terminé avec succès."
else
  echo "[BACKUP] BACKUP_S3_URI non défini — archive chiffrée prête localement : ${ENC_FILE}"
fi

echo "BACKUP_OK:${ENC_FILE}"
