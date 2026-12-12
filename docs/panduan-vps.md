# Panduan Deploy, Hardening, Backup, dan Update VPS Ubuntu

Target: Ubuntu 22.04 / 24.04 LTS self-hosted dengan Docker Compose (container `app` + `postgres` + `caddy`, atau alternatif `cloudflared`).

---

## 1. Hardening Server (dilakukan sekali di VPS baru)

### 1.1 Buat user non-root
Masuk pertama kali sebagai `root`, lalu buat akun pengelola (mis. `deploy`):
```bash
adduser deploy
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh
cp /root/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh && chmod 600 /home/deploy/.ssh/authorized_keys
```
Uji login di terminal baru dengan `ssh deploy@IP_VPS` dan pastikan `sudo whoami` berhasil sebelum menutup sesi `root`.

### 1.2 Kunci login SSH hanya memakai SSH key
Buat berkas `/etc/ssh/sshd_config.d/99-hardening.conf`:
```ini
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
X11Forwarding no
```
Validasi dan muat ulang SSH:
```bash
sudo sshd -t && sudo systemctl reload ssh
```

### 1.3 Firewall (UFW)
Hanya buka SSH, HTTP, dan HTTPS. Port PostgreSQL (5432) **tidak pernah dibuka**:
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
sudo ufw status verbose
```
*(Jika memakai Cloudflare Tunnel `deploy/docker-compose.cloudflared.yml`, Anda bahkan tidak perlu membuka port 80 dan 443.)*

### 1.4 Pembaruan keamanan otomatis
```bash
sudo apt-get update && sudo apt-get install -y unattended-upgrades apt-listchanges
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 1.5 Pasang Docker Engine + Compose Plugin
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy
# Keluar dan masuk lagi agar grup docker aktif
```

---

## 2. Deploy Pertama Kali

1. Arahkan DNS A/AAAA domain sekolah (mis. `simkur.smkn1.sch.id`) ke IP VPS.
2. Klon repositori ke `/opt/simkur` (dimiliki user `deploy`):
   ```bash
   sudo mkdir -p /opt/simkur && sudo chown deploy:deploy /opt/simkur
   git clone <URL_REPO> /opt/simkur
   cd /opt/simkur
   ```
3. Buat `.env` dari contoh dan isi nilai acak yang kuat:
   ```bash
   cp .env.example .env
   chmod 600 .env
   openssl rand -base64 32   # pakai untuk AUTH_SECRET dan POSTGRES_PASSWORD
   nano .env
   ```
   Pastikan `AUTH_URL="https://simkur.smkn1.sch.id"` dan `DOMAIN="simkur.smkn1.sch.id"`.
4. Bangun image dan jalankan database dulu, lalu terapkan migrasi:
   ```bash
   docker compose build
   docker compose up -d postgres
   docker compose run --rm app npx prisma migrate deploy
   ```
5. Jalankan seluruh layanan (app + Caddy HTTPS otomatis):
   ```bash
   docker compose up -d
   ```
6. Buat data referensi (`peran`, `jenis_dokumen`) dan akun Admin pertama (jalankan dari mesin lokal atau container sementara dengan `DATABASE_URL` atau tambahkan akun via `psql`/script; cara paling rapi lewat image build sementara):
   ```bash
   docker compose exec -e ADMIN_EMAIL=admin@smkn1.sch.id -e ADMIN_PASSWORD='GantiPasswordKuat123!' app \
     node -e "console.log('Jalankan scripts/inisialisasi-produksi.ts via npx tsx sebelum build, atau lihat catatan di bawah')"
   ```
   Cara praktis di VPS (hanya saat instalasi pertama, tidak perlu pasang Node di host):
   ```bash
   docker run --rm --network simkur_internal \
     -e DATABASE_URL="postgresql://simkur:$(grep ^POSTGRES_PASSWORD .env | cut -d= -f2-)@postgres:5432/simkur?schema=public" \
     -e ADMIN_EMAIL="admin@smkn1.sch.id" \
     -e ADMIN_PASSWORD="GantiPasswordKuat123!" \
     -v "$PWD":/work -w /work node:22-bookworm-slim \
     sh -c "npm ci --ignore-scripts && npx prisma generate && npx tsx scripts/inisialisasi-produksi.ts"
   ```
7. Cek health check:
   ```bash
   curl -fsS https://simkur.smkn1.sch.id/api/health
   # Keluaran: {"status":"ok"}
   ```

---

## 3. Backup Harian dan Penyalinan ke Luar VPS

Skrip sudah tersedia di `scripts/backup.sh`:
- Mem-backup PostgreSQL (`pg_dump --format=custom`) dan seluruh volume `uploads` (terkompresi `.tar.gz`) beserta `SHA256SUMS`.
- Menghapus backup lokal yang lebih tua dari `BACKUP_RETENTION_DAYS` (default 14 hari).
- Menyalin ke luar VPS (mis. Google Drive, Backblaze B2, S3, atau server sekolah lain) jika `OFFSITE_RCLONE_REMOTE` diisi di `.env`.

### Pasang rclone (disarankan untuk salinan luar VPS)
```bash
sudo apt-get install -y rclone
rclone config   # buat remote, mis. "gdrive" atau "b2"
```
Isi di `.env`:
```env
BACKUP_DIR="/var/backups/simkur"
BACKUP_RETENTION_DAYS="14"
OFFSITE_RCLONE_REMOTE="gdrive:backup-simkur"
```

### Jadwalkan backup harian (cron)
```bash
sudo mkdir -p /var/backups/simkur && sudo chown deploy:deploy /var/backups/simkur
chmod +x /opt/simkur/scripts/backup.sh /opt/simkur/scripts/restore.sh
crontab -e
```
Tambahkan baris berikut (jalan tiap hari pukul 02.15):
```cron
15 2 * * * /opt/simkur/scripts/backup.sh >> /var/log/simkur-backup.log 2>&1
```
Uji segera: `bash /opt/simkur/scripts/backup.sh` lalu periksa isi `/var/backups/simkur/`.

---

## 4. Restore (Pemulihan)

Uji prosedur restore secara berkala (minimal sekali per semester):
```bash
cd /opt/simkur
bash scripts/restore.sh /var/backups/simkur/20261212-021500
```
Skrip akan:
1. Memverifikasi `SHA256SUMS`.
2. Meminta konfirmasi ketik `PULIHKAN`.
3. Menghentikan container `app`.
4. Memulihkan database (`pg_restore --clean --if-exists`) dan mengekstrak ulang `/data/uploads`.
5. Menyalakan kembali `app`.

---

## 5. Update Aplikasi Tanpa Kehilangan Data

Data persisten berada di volume Docker terpisah (`pgdata` dan `uploads`), sehingga membangun ulang container `app` tidak menghapus database maupun berkas guru.

Urutan update aman:
```bash
cd /opt/simkur

# 1. WAJIB backup sebelum update
bash scripts/backup.sh

# 2. Ambil kode terbaru
git pull origin main

# 3. Bangun image baru (aplikasi lama masih berjalan selama build)
docker compose build app

# 4. Jalankan migrasi database yang bersifat terkelola & non-destruktif
docker compose run --rm app npx prisma migrate deploy

# 5. Ganti container app dengan versi baru
docker compose up -d --no-deps app

# 6. Verifikasi health check dan log
curl -fsS https://simkur.smkn1.sch.id/api/health
docker compose logs --tail=50 app
```
**Jika update bermasalah:** jalankan `git checkout <commit_sebelumnya>`, bangun ulang `docker compose build app`, lalu jalankan `bash scripts/restore.sh <folder_backup_langkah_1>` jika migrasi database perlu dikembalikan.


---

## 6. Migrasi & Rollback Tahap 2 (Modul Supervisi)

Migrasi Tahap 2 (`tahap2_supervisi`) bersifat **100% aditif** (hanya menambah tabel `pengaturan` dan tabel berawalan `supervisi_*` serta ekstensi `btree_gist`); tidak ada kolom atau data Tahap 1 yang diubah.

### Langkah migrasi aman di VPS
1. Jalankan backup penuh terlebih dahulu:
   ```bash
   bash scripts/backup.sh
   ```
2. Tarik kode terbaru, bangun image baru, dan jalankan migrasi terkelola:
   ```bash
   git pull origin main
   docker compose build app
   docker compose run --rm app npx prisma migrate deploy
   ```
3. Pastikan jenis supervisi bawaan terisi (`ADMINISTRASI`, `PELAKSANAAN`, `MANAJERIAL`):
   ```bash
   docker run --rm --network simkur_internal \
     -e DATABASE_URL="postgresql://simkur:$(grep ^POSTGRES_PASSWORD .env | cut -d= -f2-)@postgres:5432/simkur?schema=public" \
     -v "$PWD":/work -w /work node:22-bookworm-slim \
     sh -c "npm ci --ignore-scripts && npx prisma generate && npx tsx scripts/inisialisasi-produksi.ts"
   ```
4. Jalankan container baru dan cek health check:
   ```bash
   docker compose up -d --no-deps app
   curl -fsS https://simkur.smkn1.sch.id/api/health
   ```

### Rollback Tahap 2 (jika diperlukan)
- **Cara paling aman:** pulihkan backup dari langkah 1 (`bash scripts/restore.sh <folder_backup>`) lalu kembalikan kode ke commit sebelum Tahap 2.
- **Rollback skema khusus Tahap 2 tanpa menyentuh data Tahap 1** (hanya jika belum ada data Supervisi yang ingin dipertahankan):
  ```bash
  docker compose stop app
  docker compose exec -T postgres psql -U simkur -d simkur < prisma/rollback-tahap2.sql
  ```


---

## 7. Migrasi & Rollback Tahap 3 (Modul Jurnal Mengajar & Guru Pengganti)

Migrasi Tahap 3 (`tahap3_jurnal`) bersifat **100% aditif** (hanya menambah tabel berawalan `jadwal_`, `kalender_`, `piket_`, `jurnal_`, `berhalangan_`, `penugasan_pengganti`); tidak ada data Tahap 1 maupun Tahap 2 yang diubah.

### Langkah migrasi aman di VPS
1. Jalankan backup penuh terlebih dahulu:
   ```bash
   bash scripts/backup.sh
   ```
2. Tarik kode terbaru, bangun image baru, dan terapkan migrasi:
   ```bash
   git pull origin main
   docker compose build app
   docker compose run --rm app npx prisma migrate deploy
   ```
3. Jalankan container baru dan verifikasi health check:
   ```bash
   docker compose up -d --no-deps app
   curl -fsS https://simkur.smkn1.sch.id/api/health
   ```
   *(Pastikan variabel `TZ=Asia/Makassar` tetap terpasang di `docker-compose.yml` agar seluruh jadwal piket & hari efektif berjalan di zona WITA.)*

### Rollback Tahap 3 (jika diperlukan)
- **Cara paling aman:** pulihkan backup dari langkah 1 (`bash scripts/restore.sh <folder_backup>`) lalu kembalikan kode ke commit sebelum Tahap 3.
- **Rollback skema khusus Tahap 3 tanpa menyentuh data Tahap 1 & 2:**
  ```bash
  docker compose stop app
  docker compose exec -T postgres psql -U simkur -d simkur < prisma/rollback-tahap3.sql
  ```


---

## 8. Migrasi & Rollback Tahap 4 (Pusat Laporan & Cetak)

Migrasi Tahap 4 (`tahap4_laporan`) bersifat **100% aditif** (hanya menambah 6 tabel berawalan `laporan_*` beserta trigger append-only & immutability); data Tahap 1–3 tidak diubah.

### Catatan Sumber Daya VPS (Chromium Headless)
- `Dockerfile` memasang `chromium`, `fonts-liberation`, dan `fonts-dejavu-core` di dalam container sehingga cetak PDF berjalan 100% offline dengan font resmi yang konsisten.
- `docker-compose.yml` memasang `shm_size: 256m`, `mem_limit: 1536m`, dan batas antrean `LAPORAN_MAX_CONCURRENT=2`. Disarankan VPS minimal **2 vCPU / 4 GB RAM** (atau aktifkan swap 2 GB bila memakai VPS 2 GB RAM dan turunkan `LAPORAN_MAX_CONCURRENT=1` di `.env`).
- Browser Chromium otomatis menutup setelah 60 detik idle sehingga pemakaian RAM tetap ringan saat tidak ada proses cetak.
- `scripts/backup.sh` otomatis menyertakan folder arsip permanen `laporan-terbit/` dan aset kop/logo `laporan-aset/`, sambil mengecualikan berkas sementara `laporan-tmp/`.

### Langkah migrasi aman di VPS
1. Jalankan backup penuh terlebih dahulu:
   ```bash
   bash scripts/backup.sh
   ```
2. Tarik kode terbaru, bangun image baru (akan memasang Chromium & font), lalu terapkan migrasi:
   ```bash
   git pull origin main
   docker compose build app
   docker compose run --rm app npx prisma migrate deploy
   ```
3. Jalankan container baru dan verifikasi health check:
   ```bash
   docker compose up -d --no-deps app
   curl -fsS https://simkur.smkn1.sch.id/api/health
   ```

### Rollback Tahap 4 (jika diperlukan)
- **Cara paling aman:** pulihkan backup dari langkah 1 (`bash scripts/restore.sh <folder_backup>`) lalu kembalikan kode ke commit sebelum Tahap 4.
- **Rollback skema khusus Tahap 4 tanpa menyentuh data Tahap 1–3:**
  ```bash
  docker compose stop app
  docker compose exec -T postgres psql -U simkur -d simkur < prisma/rollback-tahap4.sql
  ```
