# Panduan Uji Coba Cetak Laporan (Waka Kurikulum & Kepala Sekolah)

Panduan singkat ini digunakan untuk memverifikasi kerapian cetak, kop sekolah, blok tanda tangan, dan kerahasiaan dokumen **Tahap 4 (Pusat Laporan & Cetak)** bersama Waka Kurikulum dan Kepala Sekolah sebelum dipakai resmi.

## 1. Persiapan Pengaturan Dokumen (Waka Kurikulum — ±10 menit)
1. Masuk sebagai **Waka Kurikulum**, buka menu **Pengaturan Dokumen** (`/waka/laporan/pengaturan`).
2. Isi identitas sekolah (Nama Sekolah, Kode Sekolah, Alamat, Kontak, Kota Tempat Tanda Tangan mis. `Banjarmasin`).
3. Unggah **Logo Sekolah** (PNG transparan atau JPG) — atau unggah **Gambar Kop Utuh** bila sekolah sudah memiliki desain kop baku.
4. Periksa nama & NIP **Kepala Sekolah**, **Waka Kurikulum**, serta masing-masing **Kajur**.
5. Pastikan **Pola Penomoran** (bawaan: `{urut:3}/{kode}/{bulan_romawi}/{tahun}`), ukuran kertas (**A4** atau **F4**), margin, dan font resmi (**Liberation Serif** setara Times New Roman).
6. Klik **Simpan Pengaturan Dokumen**.

## 2. Uji Cetak 4 Laporan Utama (Waka & Kepsek — ±15 menit)
Buka menu **Pusat Laporan** (`/laporan`) dan uji laporan berikut:
1. **#1 Rekap Kelengkapan Perangkat Ajar per Guru (`PA_GURU`)** — pilih format **PDF (Draf)** dan **Excel (.xlsx)**.
   - Cek: orientasi lanskap, header tabel berulang saat tabel melintasi 2 halaman, tidak ada baris yang terpotong di tengah halaman, dan tanda air `DRAF` terlihat samar.
   - Buka `.xlsx` di Microsoft Excel / LibreOffice Calc: pastikan judul, header ungu, AutoFilter, dan persentase terbaca rapi.
2. **#4 Lembar Hasil Supervisi per Guru (`SUP_HASIL`)** — pilih satu sesi supervisi terkunci.
   - Cek: tabel aspek & indikator lengkap, skor akhir & kategori benar, serta 3 blok tanda tangan (**Guru**, **Penilai**, dan **Mengetahui Kepala Sekolah** di tengah bawah).
3. **#7 Rekap Kepatuhan Pengisian Jurnal (`JUR_KEPATUHAN`)** — pilih satu bulan berjalan.
   - Cek: jumlah **Hari Efektif** cocok dengan kalender akademik (hari libur & ujian tidak ikut dihitung sebagai belum diisi).
4. **#11 Laporan Ringkasan Kurikulum Pimpinan (`RINGKASAN_KEPSEK`)** — uji dengan akun **Kepala Sekolah** dan **Waka**.
   - Cek: rangkuman Perangkat Ajar, Supervisi (agregat tanpa nama/skor guru), dan Jurnal/Pengganti tersaji dalam beberapa halaman yang rapi.

## 3. Uji Penerbitan Resmi & Revisi (Waka Kurikulum — ±5 menit)
1. Pada laporan **#2 Rekap Perangkat Ajar per Jurusan (`PA_JURUSAN`)**, klik **Terbitkan Resmi (PDF)**.
2. Verifikasi:
   - Dokumen mendapat nomor surat resmi (tanpa tanda air `DRAF`).
   - Dokumen muncul di halaman **Riwayat & Arsip** (`/laporan/riwayat`) dengan status **Aktif (v1)**.
3. Coba ubah satu teks di **Pengaturan Dokumen**, lalu unduh ulang PDF v1 dari Arsip: pastikan isi PDF v1 tetap sama persis (tidak ikut berubah).
4. Terbitkan ulang laporan yang sama: pastikan muncul **v2 (Aktif)** dengan nomor urut baru, dan **v1** otomatis berstatus **Digantikan**.

## 4. Uji Kerahasiaan Lintas Peran (Wajib sebelum operasional)
- Masuk sebagai **Guru**: buka `/laporan` → pastikan hanya muncul laporan yang diizinkan, tanpa pilihan guru/jurusan lain, dan arsip hanya menampilkan dokumen milik dirinya sendiri.
- Masuk sebagai **Kajur**: buka laporan **#9 Rekap Ketidakhadiran Guru (`JUR_ABSENSI`)** → pastikan kolom **Uraian Alasan** TIDAK muncul (hanya kategori Sakit/Izin/Dinas/Lainnya).
- Masuk sebagai **Admin**: pastikan menu **Pusat Laporan** tidak tampil, dan akses langsung ke `/laporan` otomatis diarahkan ke halaman ditolak (`/403`).

## Daftar Periksa Persetujuan Cetak Fisik
- [ ] Cetak 1 lembar PDF ke printer sekolah (kertas A4/F4 sesuai pengaturan): margin kiri cukup untuk penjilidan/map.
- [ ] Logo/kop sekolah tajam dan tidak terpotong.
- [ ] Nama, gelar, dan NIP pejabat penandatangan sudah benar.
- [ ] Nomor halaman (`Hal. X / Y`) dan tanggal cetak WITA tampil di bagian bawah setiap halaman.
