#!/usr/bin/env bash
# ==============================================================================
# Point 25 : Test de restauration complète sur un environnement isolé
# ==============================================================================
set -euo pipefail

: "${ENC_FILE:?ENC_FILE (chemin du fichier .sql.gz.enc) est requis}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY est requis}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL (base isolée de test) est requis}"

if [[ -f "${ENC_FILE}.sha256" ]]; then
  echo "[RESTORE TEST] Vérification SHA-256..."
  sha256sum -c "${ENC_FILE}.sha256"
fi

TMP_SQL="$(mktemp /tmp/nanasore_restore_XXXXXX.sql)"
trap 'rm -f "${TMP_SQL}"' EXIT

echo "[RESTORE TEST] Déchiffrement AES-256..."
openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -md sha256 \
  -in "${ENC_FILE}" \
  -pass env:BACKUP_ENCRYPTION_KEY | gunzip > "${TMP_SQL}"

echo "[RESTORE TEST] Restauration complète dans l'environnement isolé..."
psql -v ON_ERROR_STOP=1 "${RESTORE_DATABASE_URL}" < "${TMP_SQL}" >/dev/null

TABLE_COUNT="$(psql -t -A "${RESTORE_DATABASE_URL}" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';")"
echo "[RESTORE TEST] Tables restaurées dans public : ${TABLE_COUNT}"
if [[ "${TABLE_COUNT}" -lt 1 ]]; then
  echo "[RESTORE TEST] ÉCHEC : aucune table restaurée." >&2
  exit 1
fi

echo "RESTORE_OK:tables=${TABLE_COUNT}"
