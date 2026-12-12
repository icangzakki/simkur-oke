# Panduan Uji Coba Modul Jurnal Mengajar & Guru Pengganti (1 Jurusan, 1–2 Pekan)

Tujuan: menguji pemakaian harian nyata di HP (kecepatan ≤ 1 menit per jurnal, penanganan guru berhalangan & pengganti, Guru Piket harian, serta rekap) pada 1 jurusan sebelum diterapkan seluruh sekolah.

## 1. Persiapan (Hari 0 — Waka Kurikulum)
1. **Impor jadwal pelajaran (Waka → Jadwal Pelajaran):** unduh template CSV, isi jadwal 1 jurusan percontohan (5–10 guru), masukkan tanggal mulai berlaku (mis. Senin pekan depan), klik **Periksa dulu** lalu **Impor versi jadwal**.
2. **Atur kalender akademik (Waka → Kalender Akademik):** masukkan seluruh tanggal libur nasional atau hari kegiatan/ujian (*Tanpa KBM*) dalam 2 pekan uji coba agar tidak dihitung sebagai "jurnal belum diisi".
3. **Atur jadwal Guru Piket (Waka → Jadwal Piket):** tetapkan 1–2 guru piket per hari untuk Senin–Jumat pekan uji coba.
4. **Periksa pengaturan (Waka → Pengaturan Jurnal):** pastikan hari sekolah (5 atau 6 hari), batas waktu pengisian (default +2 hari efektif WITA), jendela edit (default 120 menit), dan izin piket menetapkan pengganti sesuai kebijakan sekolah.

## 2. Uji Coba Harian Pekan 1 (Kecepatan HP & Pengisian Jurnal)
- **Target waktu ≤ 1 menit:** minta 5–10 guru membuka **Jurnal Hari Ini** di HP seusai jam mengajar, ketuk **Isi Jurnal ›**, ketik materi + ringkasan + sesuaikan angka hadir/sakit/izin/alfa, lalu ketuk **Kirim Jurnal**.
- **Uji opsi tidak terlaksana:** minta 1 guru memilih **Tidak Terlaksana** pada satu sesi uji, coba kirim tanpa uraian alasan (harus ditolak), lalu isi kategori + alasan.
- **Uji tautan Perangkat Ajar:** minta 1 guru menautkan dokumen Perangkat Ajar miliknya di bagian opsional.
- **Uji hari libur / tanpa KBM:** pada tanggal yang ditandai Libur/Tanpa KBM, pastikan **tidak** muncul tagihan jurnal dan tidak masuk daftar **Belum Diisi**.

## 3. Uji Coba Pekan 2 (Berhalangan, Piket & Pengganti)
- **Laporan guru + lampiran:** minta 1 guru membuka **Lapor Berhalangan**, isi kategori Sakit + uraian pribadi + unggah lampiran surat PDF/foto + tugas titipan siswa.
- **Uji Guru Piket pada hari bertugas vs luar hari tugas:**
  - Guru Piket **hari ini** membuka menu **Piket Hari Ini** (`/hari-ini`), melihat guru berhalangan (**tanpa** melihat uraian alasan maupun lampiran!), memilih kandidat guru kosong (perhatikan tanda **Serumpun** & **Pengganti bulan ini**), lalu klik **Tetapkan Pengganti**.
  - Coba login sebagai Guru Piket **besok** hari ini → menu *Piket Hari Ini* tidak muncul dan akses langsung `/hari-ini` ditolak (**403**).
- **Uji konfirmasi & penolakan pengganti:** calon pengganti pertama mencoba klik **Tolak** (wajib alasan) → status kembali ke *Menunggu Pengganti*. Tetapkan guru kedua → klik **Konfirmasi Bersedia** → isi jurnal sebagai pengganti → pastikan status berubah **Terlaksana** dan jam masuk **Rekap Jam Pengganti**.
- **Uji ketidakhadiran mendadak:** Guru Piket / Waka mencatat guru berhalangan langsung dari panel **Catat Ketidakhadiran Mendadak** di `/hari-ini`.
- **Uji buka kunci Waka:** lewat 2 jam dari pengiriman, pastikan guru tidak bisa lagi mengedit jurnal; Waka membuka kunci lewat halaman detail jurnal dengan alasan tertulis lalu periksa catatan di **Jejak Audit Jurnal**.

## 4. Pemeriksaan Keamanan Wajib
1. **Guru A vs Guru B:** salin tautan `/jurnal/<id>` milik Guru A lalu buka dari akun Guru B → harus **404**.
2. **Privasi alasan berhalangan:** salin tautan `/api/berhalangan/<id>/lampiran`, buka dari akun **Kajur**, **Guru Piket**, **Guru lain**, dan **Admin** → semuanya harus ditolak (**404**). Hanya pemilik, Waka, dan Kepsek yang bisa mengunduh (**200**).
3. **Admin:** pastikan tidak ada menu Jurnal/Piket dan akses langsung `/waka/jurnal`, `/hari-ini`, `/jurnal/<id>` ditolak.
