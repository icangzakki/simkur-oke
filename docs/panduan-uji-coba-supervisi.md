# Panduan Uji Coba Modul Supervisi Satu Jurusan (5–10 Guru)

Tujuan: menguji satu siklus penuh Supervisi Pembelajaran (Administrasi + Observasi Kelas + RTL) pada satu jurusan sebelum diterapkan seluruh sekolah.

## 1. Persiapan (Hari 1 — Waka & Kepsek)
1. **Periksa instrumen (Waka → Instrumen Supervisi):** buka instrumen contoh *Administrasi* dan *Observasi Pelaksanaan Pembelajaran*. Bila perlu penyesuaian bahasa sekolah, klik **Gandakan**, edit drafnya, lalu klik **Terbitkan**.
2. **Periksa pengaturan (Waka → Pengaturan Supervisi):** pastikan ambang kategori (*Sangat Baik/Baik/Cukup/Kurang*) dan aturan *"Waka hanya memberi catatan (tidak ubah nilai)"* sesuai kebijakan sekolah.
3. **Buat jadwal (Waka / Kajur → Jadwal Supervisi):**
   - Kajur menjadwalkan 5–10 guru di jurusannya (1 sesi Administrasi dan/atau 1 sesi Observasi Kelas per guru).
   - Waka menjadwalkan supervisi untuk **Kajur dalam perannya sebagai guru** (penilai: Waka atau Kajur jurusan lain).
   - Kepala Sekolah menjadwalkan supervisi **Manajerial** untuk Kajur dan Waka.
   - Uji coba bentrok: coba buat dua jadwal untuk penilai yang sama pada jam tumpang tindih → sistem harus menolak dengan pesan ramah.

## 2. Pelaksanaan Penilaian di HP (Hari 2–4 — Penilai)
1. Penilai membuka **Tugas Menilai** dari HP saat observasi kelas.
2. Pada sesi **Administrasi**, buka panel **Referensi Perangkat Ajar Guru** untuk mengecek status & mengunduh berkas Perangkat Ajar guru tersebut secara langsung.
3. Isi skor tiap indikator per aspek, perhatikan indikator status *"Tersimpan HH:mm ✓"* (draf otomatis). Uji memberi skor 1 tanpa catatan lalu coba **Kunci & Kirim** → sistem harus meminta catatan wajib.
4. Lengkapi seluruh indikator, isi Kesimpulan/Kekuatan/Area Perbaikan, lalu tekan **Kunci & Kirim**.

## 3. Catatan Waka, Pembukaan Kunci, dan RTL (Hari 4–5)
1. **Catatan Waka:** Waka membuka **Supervisi Sekolah → Detail**, menambahkan catatan penguatan, dan memastikan skor penilai tetap terkunci.
2. **Uji Buka Kunci:** pada 1 kasus uji, Waka klik **Buka Kunci**, coba kirim tanpa alasan (harus ditolak), lalu isi alasan tertulis → pastikan tercatat di **Jejak Audit**, penilai menyunting draf, lalu kunci kembali.
3. **Tindak Lanjut (RTL):** penilai membuat 1 RTL (uraian + tenggat) → guru membuka **Supervisi Saya**, mengubah status menjadi *Berjalan* lalu *Selesai* disertai refleksi → penilai memverifikasi selesai.

## 4. Pemeriksaan Kerahasiaan Wajib (Hari 5, 10 menit)
Catat alamat detail supervisi milik Guru A (`/supervisi/1`):
1. Login sebagai **Guru B** → buka `/supervisi/1` dan `PATCH /api/supervisi/1/draf` → harus ditolak (**404/403**).
2. Login sebagai **Admin** → tidak ada menu Supervisi, akses langsung `/supervisi/1` dan `/waka/supervisi` ditolak.
3. Login sebagai **Guru A** saat penilaian masih **Draf** → hasil belum terlihat sebelum dikunci.
4. Login sebagai **Waka** pada supervisi di mana Waka sendiri subjeknya → tombol Catatan Waka dan Buka Kunci tidak tersedia untuk dirinya sendiri.
