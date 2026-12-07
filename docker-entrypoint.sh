#!/bin/sh
# Titik masuk container. Menyiapkan tabel database lalu menjalankan server.
#
# RUN_DB_SETUP=true  (bawaan)  jalankan scripts/db-setup.js dulu. Aman diulang
#                              karena db/schema.sql memakai IF NOT EXISTS.
# RUN_DB_SETUP=false           lewati, langsung jalankan server.
set -e

if [ "${RUN_DB_SETUP:-true}" = "true" ]; then
  echo "[entrypoint] Menyiapkan tabel database..."
  node scripts/db-setup.js
fi

exec "$@"
