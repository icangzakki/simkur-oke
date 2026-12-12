#!/usr/bin/env bash
# Memulihkan database dan folder unggahan dari satu folder hasil scripts/backup.sh.
# Pemakaian: bash scripts/restore.sh /var/backups/simkur/20261212-021500
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Pemakaian: $0 <folder_backup>" >&2
  exit 1
fi

SUMBER="$1"
APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$APP_DIR"

for f in db.dump uploads.tar.gz SHA256SUMS; do
  if [ ! -f "$SUMBER/$f" ]; then
    echo "Berkas tidak ditemukan: $SUMBER/$f" >&2
    exit 1
  fi
done

echo "Memverifikasi checksum backup..."
(cd "$SUMBER" && sha256sum -c SHA256SUMS)

echo ""
echo "PERINGATAN: Restore akan MENIMPA seluruh data database dan berkas unggahan saat ini."
read -r -p "Ketik PULIHKAN untuk melanjutkan: " KONFIRMASI
if [ "$KONFIRMASI" != "PULIHKAN" ]; then
  echo "Dibatalkan."
  exit 1
fi

echo "1. Menghentikan container app agar tidak ada transaksi selama restore..."
docker compose stop app

echo "2. Memulihkan database PostgreSQL..."
docker compose exec -T postgres pg_restore -U simkur -d simkur --clean --if-exists --no-owner --no-privileges < "$SUMBER/db.dump"

echo "3. Memulihkan berkas unggahan..."
docker compose run --rm -T --no-deps --entrypoint sh app -c "rm -rf /data/uploads/* && tar -xzf - -C /data && mkdir -p /data/uploads/_tmp /data/uploads/laporan-tmp /data/uploads/laporan-terbit /data/uploads/laporan-aset" < "$SUMBER/uploads.tar.gz"

echo "4. Menyalakan kembali container app..."
docker compose up -d app

echo "Restore selesai. Periksa kesehatan layanan:"
echo "  curl -fsS https://\$DOMAIN/api/health"
