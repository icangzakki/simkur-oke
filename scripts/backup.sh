#!/usr/bin/env bash
# Backup harian database PostgreSQL + folder unggahan ke disk lokal,
# dengan retensi otomatis dan salinan opsional ke luar VPS (rclone).
#
# Contoh cron harian pukul 02.15 (crontab -e):
#   15 2 * * * /opt/simkur/scripts/backup.sh >> /var/log/simkur-backup.log 2>&1
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$APP_DIR"

if [ -f .env ]; then
  set -a; source .env; set +a
fi

BACKUP_DIR="${BACKUP_DIR:-/var/backups/simkur}"
RETENSI_HARI="${BACKUP_RETENTION_DAYS:-14}"
OFFSITE_REMOTE="${OFFSITE_RCLONE_REMOTE:-}"
CAP="$(date +%Y%m%d-%H%M%S)"
TUJUAN="$BACKUP_DIR/$CAP"

mkdir -p "$TUJUAN"
chmod 700 "$BACKUP_DIR" "$TUJUAN"

echo "[$CAP] Mulai backup SIMKUR..."

# 1. Dump database PostgreSQL dalam format custom terkompresi
docker compose exec -T postgres pg_dump -U simkur -d simkur --format=custom --compress=9 > "$TUJUAN/db.dump"

# 2. Arsipkan volume unggahan (mencakup perangkat ajar, lampiran, laporan-terbit & laporan-aset; kecualikan folder sementara)
docker compose exec -T app tar -czf - --exclude='_tmp' --exclude='laporan-tmp' -C /data uploads > "$TUJUAN/uploads.tar.gz"

# 3. Buat checksum untuk verifikasi integritas saat restore
(cd "$TUJUAN" && sha256sum db.dump uploads.tar.gz > SHA256SUMS)

echo "[$CAP] Backup lokal selesai: $TUJUAN"

# 4. Salin ke luar VPS jika OFFSITE_RCLONE_REMOTE dikonfigurasi
if [ -n "$OFFSITE_REMOTE" ]; then
  if command -v rclone >/dev/null 2>&1; then
    rclone copy "$TUJUAN" "$OFFSITE_REMOTE/$CAP" --transfers=2
    echo "[$CAP] Tersalin ke lokasi luar VPS: $OFFSITE_REMOTE/$CAP"
  else
    echo "[$CAP] PERINGATAN: OFFSITE_RCLONE_REMOTE diisi tetapi rclone belum terpasang." >&2
  fi
fi

# 5. Hapus backup lokal yang lebih lama dari retensi
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETENSI_HARI" -exec rm -rf {} +
echo "[$CAP] Pembersihan backup > $RETENSI_HARI hari selesai."
