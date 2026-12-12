# SIMKUR SMK — Sistem Informasi Waka Kurikulum

Aplikasi web untuk digitalisasi tugas Wakil Kepala Sekolah Bidang Kurikulum SMK (Kurikulum Merdeka).
Antarmuka berbahasa Indonesia, mobile-first, dan dirancang untuk deploy self-hosted di VPS Ubuntu.

**Status:** Seluruh **Tahap 1 (Fondasi + Perangkat Ajar)**, **Tahap 2 (Supervisi Pembelajaran)**, **Tahap 3 (Jurnal Mengajar & Guru Pengganti)**, dan **Tahap 4 (Pusat Laporan & Cetak)** sudah selesai penuh (kode, migrasi, pengujian otomatis, dan konfigurasi deploy VPS).

## Fitur Tahap 1
- **Multi-peran:** Kepala Sekolah, Waka Kurikulum, Kajur (terikat jurusan), Guru, dan Admin. Satu akun dapat memiliki lebih dari satu peran (mis. Kajur sekaligus Guru).
- **Keamanan server-side:** Auth.js (cookie `httpOnly`), hash password `argon2id`, pembatasan percobaan login (5 gagal/email atau 20/IP dalam 15 menit), pemeriksaan peran dari database pada setiap permintaan, validasi isi berkas (PDF/DOCX), dan route unduhan aman `/api/berkas/[versiId]` (berkas di luar `public/`). Admin tidak memiliki akses ke dokumen, status, maupun catatan.
- **Data master & Impor CSV:** jurusan, tahun ajaran/semester, mapel, rombel, guru, dan pengampu. Tersedia template CSV, validasi atomik dengan pesan galat per baris dan kolom, serta password sementara sekali tampil untuk akun guru baru.
- **Modul Perangkat Ajar:**
  - Penetapan dokumen wajib per semester (ATP, KKTP, Modul Ajar, Prota, Promes) beserta tenggat oleh Waka → kewajiban guru terbentuk otomatis dari pengampu.
  - Unggah dan revisi berversi (riwayat versi + unduhan aman).
  - Alur status: `Belum → Diajukan → Telaah Kajur → Verifikasi Waka → Menunggu Pengesahan → Disahkan` (atau kembali ke `Revisi` dengan catatan wajib). Benturan kepentingan ditangani otomatis (Kajur tidak menelaah dokumennya sendiri).
  - Log status bersifat *append-only* (dilindungi trigger PostgreSQL, tidak bisa diedit atau dihapus).
  - Dashboard per peran (Waka dengan filter semester & jurusan, Kajur, Kepala Sekolah dengan pengesahan satuan & massal, Guru dengan catatan revisi yang harus ditindaklanjuti).

## Fitur Tahap 2 — Modul Supervisi Pembelajaran
- **Aturan siapa menilai siapa & anti-diri-sendiri:** Kepsek menilai Waka dan Kajur; Kajur menilai Guru di jurusannya; Waka mengelola instrumen/jadwal dan boleh menilai guru bila diizinkan; Kajur-sebagai-guru dinilai oleh Waka atau Kajur jurusan lain. Penilaian diri sendiri ditolak di server dan `CHECK` database.
- **Instrumen berversi:** dikelola Waka (`/waka/supervisi/instrumen`), aspek → indikator → deskriptor skala 1–N. Instrumen terbit terkunci permanen oleh trigger PostgreSQL; perubahan dilakukan dengan tombol **Gandakan** menjadi versi baru. Tersedia 4 instrumen contoh (Administrasi, Observasi Kelas, Manajerial Kajur, Manajerial Waka).
- **Penjadwalan anti-bentrok:** `/supervisi/jadwal` menolak bentrok penilai maupun subjek di level server dan constraint `EXCLUDE USING gist` PostgreSQL.
- **Form observasi mobile-first:** satu aspek per layar (`/supervisi/tugas/[id]/nilai`), simpan draf otomatis (`PATCH /api/supervisi/[id]/draf`), pratinjau skor & kategori real-time, catatan wajib untuk skor 1, dan **Kunci & Kirim** yang membekukan skor/kategori.
- **Kerahasiaan & Catatan Waka:** guru hanya melihat hasil miliknya setelah terkunci (tidak melihat draf atau hasil guru lain); Waka hanya memberi catatan (`supervisi_catatan_waka`, append-only) tanpa mengubah skor penilai (pengaturan terpusat di `/waka/supervisi/pengaturan`); pembukaan kunci oleh Waka (atau Kepsek bila Waka subjeknya) wajib beralasan tertulis dan tercatat di `supervisi_log` (append-only).
- **Integrasi Perangkat Ajar:** pada supervisi jenis *Administrasi*, penilai berwenang melihat status & mengunduh berkas Perangkat Ajar guru subjek langsung dari panel referensi.
- **Tindak Lanjut (RTL) & Dashboard:** penilai membuat RTL → guru memperbarui progres & refleksi → penilai memverifikasi. Dashboard tersedia untuk Waka, Kajur, Kepsek, dan Guru.
- Panduan uji coba supervisi satu jurusan: [docs/panduan-uji-coba-supervisi.md](docs/panduan-uji-coba-supervisi.md).

## Fitur Tahap 3 — Modul Jurnal Mengajar & Guru Pengganti (WITA / `Asia/Makassar`)
- **Impor jadwal berversi:** Waka mengimpor CSV jadwal pelajaran (`/waka/jurnal/jadwal`, template dapat diunduh di `/api/jurnal/template-jadwal`) dengan tanggal mulai berlaku sehingga jurnal lampau tetap merujuk jadwal aslinya. Kolom `sumber` dan `referensi_eksternal` disiapkan untuk integrasi API di masa depan.
- **Kalender akademik minimal:** Waka mengatur tanggal libur, hari tanpa KBM (ujian/kegiatan), dan hari efektif (`/waka/jurnal/kalender`). Hari libur/tanpa KBM tidak dihitung sebagai "belum diisi" dan dilewati pada perhitungan batas waktu.
- **Izin Guru Piket berbasis tanggal (bukan peran baru):** Waka menjadwalkan Guru Piket (`/waka/jurnal/piket`). Menu **Piket Hari Ini** dan akses `/hari-ini` hanya aktif otomatis pada tanggal bertugas WITA; di luar hari tugas langsung ditolak di server.
- **Jurnal mengajar cepat (≤ 1 menit di HP):** `/guru/jurnal` & `/guru/jurnal/isi/[slotId]` — metadata otomatis dari jadwal, tombol `−`/`+` kehadiran cepat, opsi *Tidak Terlaksana* wajib alasan, tautan opsional ke Perangkat Ajar milik guru sendiri (Tahap 1), simpan otomatis draf (`PATCH /api/jurnal/draf`), anti-duplikat per `(tanggal, slot)`, penanda **Terlambat** lewat batas `+2 hari efektif` (dapat diatur), jendela edit pasca-kirim, dan **Buka Kunci** oleh Waka dengan alasan tertulis tercatat di `jurnal_log` (append-only).
- **Guru berhalangan & pengganti:** lapor berhalangan (`/guru/berhalangan`) atau catat mendadak oleh Waka/Piket (`/hari-ini`). **Privasi alasan sensitif:** uraian dan lampiran (`/api/berhalangan/[id]/lampiran`) HANYA terlihat oleh pemilik, Waka, dan Kepsek — Kajur, Guru Piket, Guru lain, dan Admin tidak pernah menerimanya. Pencarian **guru kosong** menampilkan kandidat bebas bentrok dengan penanda *Serumpun* dan beban jam pengganti bulan ini; penetapan → konfirmasi/tolak (wajib alasan) → isi jurnal pengganti → masuk rekap jam pengganti.
- **Rekap, Dashboard & Integrasi Supervisi:** dashboard per peran (`/guru/jurnal/rekap`, `/kajur/jurnal`, `/waka/jurnal`, `/kepsek/jurnal`) yang hanya menghitung hari efektif; saat menjadwalkan Supervisi (Tahap 2), sistem memberi peringatan lembut bila guru tidak terjadwal di rombel/jam tersebut atau tercatat berhalangan.
- Panduan uji coba jurnal & pengganti 1–2 pekan: [docs/panduan-uji-coba-jurnal.md](docs/panduan-uji-coba-jurnal.md).

## Fitur Tahap 4 — Pusat Laporan & Cetak (PDF & Excel)
- **Katalog 11 laporan berbasis registry (`src/modules/laporan/registry.ts`):**
  - **A. Perangkat Ajar:** `#1 PA_GURU` (kelengkapan per guru), `#2 PA_JURUSAN` (rekap per jurusan/semester), `#3 PA_BELUM` (belum mengumpulkan/revisi).
  - **B. Supervisi:** `#4 SUP_HASIL` (lembar hasil per guru + 3 blok TTD), `#5 SUP_REKAP` (agregat tanpa nama/skor guru), `#6 SUP_RTL` (daftar RTL & keterlambatan).
  - **C. Jurnal & Pengganti (hanya hari efektif):** `#7 JUR_KEPATUHAN`, `#8 JUR_PENGGANTI`, `#9 JUR_ABSENSI` (uraian alasan hanya untuk pemilik, Waka, Kepsek; Kajur hanya kategori), `#10 JUR_BUKU` (buku jurnal mengajar).
  - **D. Pimpinan:** `#11 RINGKASAN_KEPSEK` (ringkasan kurikulum lintas modul untuk Kepsek & Waka).
- **Hak akses & privasi ketat di server:** Admin ditolak total; Guru terkunci pada datanya sendiri; Kajur terkunci pada jurusannya dan tidak melihat uraian ketidakhadiran; seluruh unduhan melalui route aman (`/api/laporan/pekerjaan/[id]/unduh` dan `/api/laporan/terbit/[id]/pdf`) serta tercatat di `laporan_log` (append-only).
- **Pengaturan dokumen per tahun ajaran (`/waka/laporan/pengaturan`):** kop sekolah, unggah logo/gambar kop, blok TTD (Kepsek, Waka, Kajur), pola penomoran atomik bebas duplikat (`{urut:3}/{kode}/{bulan_romawi}/{tahun}`), pilihan kertas A4/F4, margin, dan font resmi terbundel (`Liberation Serif` / `Liberation Sans`).
- **Dokumen Draf vs Diterbitkan (`/laporan` & `/laporan/riwayat`):** DRAF bertanda air dan dibuat on-demand di latar belakang (dibatasi `LAPORAN_MAX_CONCURRENT`); dokumen TERBIT oleh Waka membekukan data & pengaturan, memberi nomor resmi, menyimpan PDF permanen di `laporan-terbit/` (dilindungi trigger PostgreSQL agar tidak bisa diubah/dihapus), dan menerbitkan ulang menghasilkan versi revisi baru serta menandai versi lama **Digantikan**.
- **Format keluaran:** PDF cetak rapi via Chromium headless (`playwright-core`, header tabel berulang, baris tidak terpotong, footer nomor halaman & waktu cetak WITA) dan Excel `.xlsx` aman (`exceljs` dengan sanitasi *formula injection*).
- Panduan uji coba cetak bersama Waka & Kepsek: [docs/panduan-uji-coba-laporan.md](docs/panduan-uji-coba-laporan.md).

## Menjalankan Lokal

Prasyarat: Node 20+, PostgreSQL 15+.

```bash
npm install
cp .env.example .env          # isi DATABASE_URL, AUTH_SECRET (openssl rand -base64 32), SEED_PASSWORD
npx prisma migrate deploy     # membuat tabel dan aturan integritas
npm run db:seed               # mengisi data contoh (JANGAN dijalankan di produksi)
npm run dev                   # http://localhost:3000
```

Akun contoh hasil seed (password sesuai `SEED_PASSWORD` di `.env`):
- `admin@contoh.sch.id` (Admin)
- `kepsek@contoh.sch.id` (Kepala Sekolah)
- `waka@contoh.sch.id` (Waka Kurikulum)
- `kajur.tkj@contoh.sch.id`, `kajur.tbsm@contoh.sch.id` (Kajur + Guru)
- `siti@contoh.sch.id`, `dewi@contoh.sch.id`, `eko@contoh.sch.id`, `joko@contoh.sch.id` (Guru)

### Pengujian Otomatis
```bash
npm test                      # menyiapkan database uji simkur_test + menjalankan seluruh tes Vitest
npm run lint                  # pemeriksaan tipe TypeScript
npm run build                 # build produksi (output: standalone)
```
Panduan uji coba lapangan untuk 1 jurusan (5–10 guru) tersedia di [docs/panduan-uji-coba-jurusan.md](docs/panduan-uji-coba-jurusan.md).

## Impor Data Master (Menu Admin → Impor CSV)

Impor dilakukan sesuai urutan ketergantungan:
1. **Jurusan**
2. **Tahun Ajaran & Semester** (aktifkan satu semester)
3. **Mata Pelajaran**
4. **Rombel / Kelas**
5. **Guru** (membuat akun + password sementara yang wajib diganti saat login pertama; isi `kajur_jurusan` bila guru tersebut juga Kajur)
6. **Pengampu** (otomatis membentuk kewajiban unggah bila dokumen wajib semester sudah ditetapkan)

Unduh template di halaman impor, simpan dari Excel sebagai **CSV UTF-8**, lalu klik **Periksa dulu** sebelum **Impor sekarang**.

## Deploy ke VPS Ubuntu, Hardening, Backup & Restore

Panduan lengkap langkah demi langkah tersedia di [docs/panduan-vps.md](docs/panduan-vps.md). Ringkasnya:

- **Deploy:** `cp .env.example .env` → isi `POSTGRES_PASSWORD`, `DOMAIN`, `AUTH_SECRET`, `AUTH_URL` → `docker compose build` → `docker compose up -d postgres` → `docker compose run --rm app npx prisma migrate deploy` → `docker compose up -d`.
- **Database terisolasi:** `postgres` hanya ada di jaringan internal Docker tanpa port publik.
- **Health check:** `GET /api/health` memeriksa konektivitas database tanpa membocorkan data sensitif.
- **Backup harian:** `scripts/backup.sh` mem-backup `pg_dump` + volume `uploads` dengan retensi dan salinan luar VPS opsional (`rclone`).
- **Restore:** `bash scripts/restore.sh <folder_backup>` (memverifikasi `SHA256SUMS` sebelum menimpa data).
- **Update aman:** backup → `git pull` → `docker compose build app` → `docker compose run --rm app npx prisma migrate deploy` → `docker compose up -d --no-deps app`.

## Struktur Kode
```
prisma/                       skema, migrasi terkelola (termasuk trigger append-only), seed
src/modules/perangkat-ajar/   logika domain Perangkat Ajar (Tahap 1)
src/modules/supervisi/        logika domain Supervisi Pembelajaran (Tahap 2)
src/modules/jurnal/           logika domain Jurnal Mengajar & Guru Pengganti (Tahap 3)
src/modules/laporan/          registry 11 laporan, mesin PDF/Excel, penomoran, terbit (Tahap 4)
src/server/                   db, password (argon2id), login-limit, session, policies, storage, impor CSV
src/app/(app)/                halaman per peran (guru, kajur, waka, kepsek, admin, dokumen/[id])
src/app/api/                  auth, health, template impor, unggah versi, unduh berkas aman
deploy/                       Caddyfile & override opsional cloudflared
scripts/                      backup.sh, restore.sh, inisialisasi-produksi.ts, uji-akses.sh
docs/                         panduan-vps.md, panduan-uji-coba-jurusan.md
tests/                        uji unit, impor CSV, siklus penuh, benturan kepentingan, kerahasiaan berkas
```

---
Developed by **icangzakki**
