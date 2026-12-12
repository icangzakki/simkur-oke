-- CreateEnum
CREATE TYPE "JenisHariKalender" AS ENUM ('EFEKTIF', 'LIBUR', 'TANPA_KBM');

-- CreateEnum
CREATE TYPE "StatusJurnal" AS ENUM ('DRAF', 'TERKIRIM');

-- CreateEnum
CREATE TYPE "KategoriKendalaKbm" AS ENUM ('KEGIATAN_SEKOLAH', 'KENDALA_SARPRAS', 'GURU_BERHALANGAN', 'CUACA_DARURAT', 'LAINNYA');

-- CreateEnum
CREATE TYPE "KategoriBerhalangan" AS ENUM ('SAKIT', 'IZIN', 'DINAS', 'LAINNYA');

-- CreateEnum
CREATE TYPE "StatusJamBerhalangan" AS ENUM ('DILAPORKAN', 'MENUNGGU_PENGGANTI', 'PENGGANTI_DITETAPKAN', 'PENGGANTI_KONFIRMASI', 'TERLAKSANA', 'TANPA_PENGGANTI', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusPenugasanPengganti" AS ENUM ('MENUNGGU_KONFIRMASI', 'DIKONFIRMASI', 'DITOLAK', 'DIBATALKAN');

-- CreateTable
CREATE TABLE "jadwal_versi" (
    "id" SERIAL NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "berlaku_mulai" DATE NOT NULL,
    "berlaku_sampai" DATE,
    "sumber" TEXT NOT NULL DEFAULT 'CSV',
    "referensi_eksternal" TEXT,
    "diimpor_oleh" UUID NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jadwal_versi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jadwal_slot" (
    "id" SERIAL NOT NULL,
    "versi_id" INTEGER NOT NULL,
    "hari" INTEGER NOT NULL,
    "jam_ke" INTEGER NOT NULL,
    "jam_mulai" TEXT NOT NULL,
    "jam_selesai" TEXT NOT NULL,
    "guru_id" UUID NOT NULL,
    "mapel_id" INTEGER NOT NULL,
    "rombel_id" INTEGER NOT NULL,
    "pengampu_id" INTEGER,
    "ruang" TEXT,
    "referensi_eksternal" TEXT,

    CONSTRAINT "jadwal_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kalender_hari" (
    "id" SERIAL NOT NULL,
    "tanggal" DATE NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "jenis" "JenisHariKalender" NOT NULL,
    "keterangan" TEXT NOT NULL DEFAULT '',
    "diubah_oleh" UUID NOT NULL,
    "diubah_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kalender_hari_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "piket_jadwal" (
    "id" SERIAL NOT NULL,
    "tanggal" DATE NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "ditetapkan_oleh" UUID NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "piket_jadwal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jurnal" (
    "id" SERIAL NOT NULL,
    "tanggal" DATE NOT NULL,
    "jadwal_slot_id" INTEGER NOT NULL,
    "guru_terjadwal_id" UUID NOT NULL,
    "guru_pengisi_id" UUID NOT NULL,
    "sebagai_pengganti" BOOLEAN NOT NULL DEFAULT false,
    "penugasan_pengganti_id" INTEGER,
    "status" "StatusJurnal" NOT NULL DEFAULT 'DRAF',
    "terlaksana" BOOLEAN NOT NULL DEFAULT true,
    "kategori_tidak_terlaksana" "KategoriKendalaKbm",
    "alasan_tidak_terlaksana" TEXT,
    "materi" TEXT,
    "ringkasan" TEXT,
    "hadir" INTEGER NOT NULL DEFAULT 0,
    "sakit" INTEGER NOT NULL DEFAULT 0,
    "izin" INTEGER NOT NULL DEFAULT 0,
    "alfa" INTEGER NOT NULL DEFAULT 0,
    "nama_tidak_hadir" TEXT,
    "kendala" TEXT,
    "kewajiban_id" INTEGER,
    "terlambat" BOOLEAN NOT NULL DEFAULT false,
    "dikirim_at" TIMESTAMPTZ,
    "kunci_dibuka_sampai" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "jurnal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "berhalangan" (
    "id" SERIAL NOT NULL,
    "guru_id" UUID NOT NULL,
    "tanggal_mulai" DATE NOT NULL,
    "tanggal_selesai" DATE NOT NULL,
    "kategori" "KategoriBerhalangan" NOT NULL,
    "uraian" TEXT,
    "lampiran_kunci" TEXT,
    "lampiran_nama" TEXT,
    "lampiran_mime" TEXT,
    "lampiran_ukuran" INTEGER,
    "tugas_siswa" TEXT,
    "dilaporkan_oleh" UUID NOT NULL,
    "mendadak" BOOLEAN NOT NULL DEFAULT false,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "berhalangan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "berhalangan_jam" (
    "id" SERIAL NOT NULL,
    "berhalangan_id" INTEGER NOT NULL,
    "tanggal" DATE NOT NULL,
    "jadwal_slot_id" INTEGER NOT NULL,
    "status" "StatusJamBerhalangan" NOT NULL DEFAULT 'MENUNGGU_PENGGANTI',
    "catatan_keputusan" TEXT,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "berhalangan_jam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penugasan_pengganti" (
    "id" SERIAL NOT NULL,
    "berhalangan_jam_id" INTEGER NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_ke" INTEGER NOT NULL,
    "jam_mulai" TEXT NOT NULL,
    "jam_selesai" TEXT NOT NULL,
    "guru_pengganti_id" UUID NOT NULL,
    "ditetapkan_oleh" UUID NOT NULL,
    "via_piket" BOOLEAN NOT NULL DEFAULT false,
    "status" "StatusPenugasanPengganti" NOT NULL DEFAULT 'MENUNGGU_KONFIRMASI',
    "alasan_tolak" TEXT,
    "ditetapkan_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "direspons_at" TIMESTAMPTZ,

    CONSTRAINT "penugasan_pengganti_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jurnal_log" (
    "id" BIGSERIAL NOT NULL,
    "entitas" TEXT NOT NULL,
    "entitas_id" TEXT NOT NULL,
    "aksi" TEXT NOT NULL,
    "aktor_id" UUID NOT NULL,
    "peran_aktor" TEXT NOT NULL,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "alasan" TEXT,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jurnal_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "jadwal_versi_semester_id_berlaku_mulai_idx" ON "jadwal_versi"("semester_id", "berlaku_mulai");

-- CreateIndex
CREATE UNIQUE INDEX "jadwal_versi_semester_id_berlaku_mulai_key" ON "jadwal_versi"("semester_id", "berlaku_mulai");

-- CreateIndex
CREATE INDEX "jadwal_slot_versi_id_hari_guru_id_idx" ON "jadwal_slot"("versi_id", "hari", "guru_id");

-- CreateIndex
CREATE INDEX "jadwal_slot_versi_id_hari_rombel_id_idx" ON "jadwal_slot"("versi_id", "hari", "rombel_id");

-- CreateIndex
CREATE UNIQUE INDEX "jadwal_slot_versi_id_hari_jam_ke_rombel_id_key" ON "jadwal_slot"("versi_id", "hari", "jam_ke", "rombel_id");

-- CreateIndex
CREATE UNIQUE INDEX "jadwal_slot_versi_id_hari_jam_ke_guru_id_key" ON "jadwal_slot"("versi_id", "hari", "jam_ke", "guru_id");

-- CreateIndex
CREATE UNIQUE INDEX "kalender_hari_tanggal_key" ON "kalender_hari"("tanggal");

-- CreateIndex
CREATE INDEX "kalender_hari_semester_id_tanggal_idx" ON "kalender_hari"("semester_id", "tanggal");

-- CreateIndex
CREATE INDEX "piket_jadwal_pengguna_id_tanggal_idx" ON "piket_jadwal"("pengguna_id", "tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "piket_jadwal_tanggal_pengguna_id_key" ON "piket_jadwal"("tanggal", "pengguna_id");

-- CreateIndex
CREATE UNIQUE INDEX "jurnal_penugasan_pengganti_id_key" ON "jurnal"("penugasan_pengganti_id");

-- CreateIndex
CREATE INDEX "jurnal_guru_pengisi_id_tanggal_idx" ON "jurnal"("guru_pengisi_id", "tanggal");

-- CreateIndex
CREATE INDEX "jurnal_guru_terjadwal_id_tanggal_idx" ON "jurnal"("guru_terjadwal_id", "tanggal");

-- CreateIndex
CREATE INDEX "jurnal_tanggal_status_idx" ON "jurnal"("tanggal", "status");

-- CreateIndex
CREATE UNIQUE INDEX "jurnal_tanggal_jadwal_slot_id_key" ON "jurnal"("tanggal", "jadwal_slot_id");

-- CreateIndex
CREATE INDEX "berhalangan_guru_id_tanggal_mulai_tanggal_selesai_idx" ON "berhalangan"("guru_id", "tanggal_mulai", "tanggal_selesai");

-- CreateIndex
CREATE INDEX "berhalangan_jam_tanggal_status_idx" ON "berhalangan_jam"("tanggal", "status");

-- CreateIndex
CREATE INDEX "berhalangan_jam_berhalangan_id_idx" ON "berhalangan_jam"("berhalangan_id");

-- CreateIndex
CREATE INDEX "penugasan_pengganti_guru_pengganti_id_tanggal_status_idx" ON "penugasan_pengganti"("guru_pengganti_id", "tanggal", "status");

-- CreateIndex
CREATE INDEX "penugasan_pengganti_berhalangan_jam_id_idx" ON "penugasan_pengganti"("berhalangan_jam_id");

-- CreateIndex
CREATE INDEX "jurnal_log_entitas_entitas_id_dibuat_at_idx" ON "jurnal_log"("entitas", "entitas_id", "dibuat_at");

-- CreateIndex
CREATE INDEX "jurnal_log_dibuat_at_idx" ON "jurnal_log"("dibuat_at");

-- AddForeignKey
ALTER TABLE "jadwal_versi" ADD CONSTRAINT "jadwal_versi_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_slot" ADD CONSTRAINT "jadwal_slot_versi_id_fkey" FOREIGN KEY ("versi_id") REFERENCES "jadwal_versi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_slot" ADD CONSTRAINT "jadwal_slot_guru_id_fkey" FOREIGN KEY ("guru_id") REFERENCES "guru"("pengguna_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_slot" ADD CONSTRAINT "jadwal_slot_mapel_id_fkey" FOREIGN KEY ("mapel_id") REFERENCES "mapel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_slot" ADD CONSTRAINT "jadwal_slot_rombel_id_fkey" FOREIGN KEY ("rombel_id") REFERENCES "rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jadwal_slot" ADD CONSTRAINT "jadwal_slot_pengampu_id_fkey" FOREIGN KEY ("pengampu_id") REFERENCES "pengampu"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kalender_hari" ADD CONSTRAINT "kalender_hari_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "piket_jadwal" ADD CONSTRAINT "piket_jadwal_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_jadwal_slot_id_fkey" FOREIGN KEY ("jadwal_slot_id") REFERENCES "jadwal_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_guru_terjadwal_id_fkey" FOREIGN KEY ("guru_terjadwal_id") REFERENCES "guru"("pengguna_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_guru_pengisi_id_fkey" FOREIGN KEY ("guru_pengisi_id") REFERENCES "guru"("pengguna_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_kewajiban_id_fkey" FOREIGN KEY ("kewajiban_id") REFERENCES "kewajiban"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_penugasan_pengganti_id_fkey" FOREIGN KEY ("penugasan_pengganti_id") REFERENCES "penugasan_pengganti"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berhalangan" ADD CONSTRAINT "berhalangan_guru_id_fkey" FOREIGN KEY ("guru_id") REFERENCES "guru"("pengguna_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berhalangan_jam" ADD CONSTRAINT "berhalangan_jam_berhalangan_id_fkey" FOREIGN KEY ("berhalangan_id") REFERENCES "berhalangan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berhalangan_jam" ADD CONSTRAINT "berhalangan_jam_jadwal_slot_id_fkey" FOREIGN KEY ("jadwal_slot_id") REFERENCES "jadwal_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penugasan_pengganti" ADD CONSTRAINT "penugasan_pengganti_berhalangan_jam_id_fkey" FOREIGN KEY ("berhalangan_jam_id") REFERENCES "berhalangan_jam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penugasan_pengganti" ADD CONSTRAINT "penugasan_pengganti_guru_pengganti_id_fkey" FOREIGN KEY ("guru_pengganti_id") REFERENCES "guru"("pengguna_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ───────── Aturan integritas Modul Jurnal & Guru Pengganti (Tahap 3) ─────────

-- 1. Validitas slot jadwal
ALTER TABLE "jadwal_slot" ADD CONSTRAINT "jadwal_slot_hari_valid"
  CHECK ("hari" BETWEEN 1 AND 7);
ALTER TABLE "jadwal_slot" ADD CONSTRAINT "jadwal_slot_jam_valid"
  CHECK ("jam_ke" >= 1 AND "jam_selesai" > "jam_mulai");

-- 2. Validitas jurnal mengajar
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_kehadiran_non_negatif"
  CHECK ("hadir" >= 0 AND "sakit" >= 0 AND "izin" >= 0 AND "alfa" >= 0);
ALTER TABLE "jurnal" ADD CONSTRAINT "jurnal_tidak_terlaksana_wajib_alasan"
  CHECK (
    "status" <> 'TERKIRIM'
    OR "terlaksana" = true
    OR ("kategori_tidak_terlaksana" IS NOT NULL AND btrim(coalesce("alasan_tidak_terlaksana", '')) <> '')
  );

-- 3. Validitas guru berhalangan & cegah laporan ganda per slot/tanggal (kecuali DIBATALKAN)
ALTER TABLE "berhalangan" ADD CONSTRAINT "berhalangan_rentang_valid"
  CHECK ("tanggal_selesai" >= "tanggal_mulai");
CREATE UNIQUE INDEX "berhalangan_jam_aktif_unik"
  ON "berhalangan_jam" ("tanggal", "jadwal_slot_id")
  WHERE ("status" <> 'DIBATALKAN');

-- 4. Penugasan pengganti: maksimal 1 penugasan aktif per jam kosong, tidak ganda per guru-jam, dan tolak wajib alasan
CREATE UNIQUE INDEX "penugasan_aktif_per_jam_unik"
  ON "penugasan_pengganti" ("berhalangan_jam_id")
  WHERE ("status" IN ('MENUNGGU_KONFIRMASI', 'DIKONFIRMASI'));
CREATE UNIQUE INDEX "penugasan_aktif_per_guru_jam_unik"
  ON "penugasan_pengganti" ("guru_pengganti_id", "tanggal", "jam_ke")
  WHERE ("status" IN ('MENUNGGU_KONFIRMASI', 'DIKONFIRMASI'));
ALTER TABLE "penugasan_pengganti" ADD CONSTRAINT "penugasan_tolak_wajib_alasan"
  CHECK ("status" <> 'DITOLAK' OR btrim(coalesce("alasan_tolak", '')) <> '');

-- 5. Log audit Jurnal bersifat append-only (pakai fungsi Tahap 1) & buka kunci wajib alasan
ALTER TABLE "jurnal_log" ADD CONSTRAINT "jurnal_log_buka_kunci_alasan"
  CHECK ("aksi" <> 'JURNAL_BUKA_KUNCI' OR btrim(coalesce("alasan", '')) <> '');
CREATE TRIGGER jurnal_log_append_only BEFORE UPDATE OR DELETE ON "jurnal_log"
  FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();
