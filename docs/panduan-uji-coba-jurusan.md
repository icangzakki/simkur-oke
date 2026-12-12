# Panduan Uji Coba Satu Jurusan (5–10 Guru)

Tujuan: menguji alur nyata pada satu program keahlian selama 1 minggu sebelum dipakai seluruh sekolah.

## 1. Persiapan (Hari 1, 30 menit — Admin & Waka)
1. **Pilih 1 jurusan percontohan** (mis. TKJ) dengan 5–10 guru, 1 Kajur, 1 Waka Kurikulum, 1 Kepala Sekolah, dan 1 Admin.
2. **Impor data master** lewat menu **Admin → Impor CSV** secara berurutan:
   Jurusan → Tahun Ajaran & Semester (aktifkan semester berjalan) → Mata Pelajaran → Rombel → Guru (isi kolom `kajur_jurusan` untuk Kajur) → Pengampu.
3. **Bagikan akun secara pribadi**: berikan email + password sementara hasil impor kepada tiap guru. Minta semua login dan mengganti password pada login pertama.
4. **Tetapkan dokumen wajib** (Waka → **Dokumen Wajib**): untuk uji coba, cukup aktifkan 2 jenis dokumen dulu (mis. ATP dan Modul Ajar) dengan tenggat 5 hari ke depan agar daftar kewajiban langsung terbentuk.

## 2. Skenario Uji Harian (Hari 2–4)
- **Uji unggah & versi (semua guru):** tiap guru membuka Beranda Guru dari HP, unggah PDF atau DOCX, lalu klik **Ajukan untuk telaah**. Minta 1 guru mencoba unggah file selain PDF/DOCX (mis. `.jpg` atau file yang diubah ekstensinya menjadi `.pdf`) untuk memastikan sistem menolak dengan pesan jelas.
- **Uji revisi (Kajur + 2 guru):** Kajur membuka Beranda Kajur, klik **Mulai telaah**, unduh berkas, lalu:
  - Coba klik **Kembalikan (revisi)** tanpa catatan → harus ditolak.
  - Isi catatan perbaikan lalu kembalikan → status guru berubah menjadi **Revisi** dan catatan tampil di Beranda Guru.
  - Guru mengunggah versi ke-2 lalu mengajukan ulang → pastikan riwayat versi 1 dan versi 2 sama-sama tersimpan.
- **Uji benturan kepentingan (Kajur yang juga mengajar):** Kajur mengunggah dokumen mapelnya sendiri lalu klik **Ajukan** → pastikan tahap telaah Kajur dilewati otomatis dan langsung masuk antrean **Verifikasi Waka**.
- **Uji verifikasi & pengesahan (Waka & Kepsek):** Kajur meneruskan dokumen guru ke Waka → Waka memeriksa dan klik **Verifikasi** → Kepala Sekolah mencoba mengesahkan 1 dokumen secara satuan dan beberapa dokumen lewat **Sahkan terpilih**.

## 3. Pemeriksaan Keamanan Wajib (Hari 4, 10 menit)
Catat nomor dokumen (`/dokumen/12`) dan tautan unduh (`/api/berkas/5`) milik Guru A, lalu coba buka langsung dari browser:
1. Login sebagai **Guru B** → kedua alamat harus menampilkan halaman/respons **Tidak ditemukan (404)**.
2. Login sebagai **Admin** → kedua alamat harus ditolak (**403/404**) dan tidak ada menu dokumen.
3. Login sebagai **Kajur jurusan lain** (jika ada) → harus **404**.
4. Tanpa login → harus diarahkan ke `/masuk` atau mengembalikan **401**.

## 4. Evaluasi Sebelum Rollout Sekolah (Hari 5)
Kumpulkan catatan singkat dari 5–10 guru, Kajur, Waka, dan Kepsek:
- Apakah unggah dan telaah nyaman dipakai lewat HP?
- Apakah daftar pengampu sudah akurat (tidak ada mapel/rombel yang salah atau ganda)?
- Apakah persentase di Dashboard Waka sesuai dengan rekap manual?

Jika semua lancar, aktifkan jenis dokumen wajib lainnya (KKTP, Prota, Promes) dan impor guru serta pengampu jurusan lain.
