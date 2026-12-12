-- CreateEnum
CREATE TYPE "StatusInstrumen" AS ENUM ('DRAF', 'TERBIT', 'ARSIP');

-- CreateEnum
CREATE TYPE "StatusSupervisi" AS ENUM ('DIJADWALKAN', 'DRAF', 'TERKUNCI', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusRtl" AS ENUM ('DIRENCANAKAN', 'BERJALAN', 'SELESAI', 'TERVERIFIKASI');

-- DropIndex
DROP INDEX "peran_pengguna_unik";

-- CreateTable
CREATE TABLE "pengaturan" (
    "kunci" TEXT NOT NULL,
    "nilai" JSONB NOT NULL,
    "diubah_oleh" UUID,
    "diubah_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengaturan_pkey" PRIMARY KEY ("kunci")
);

-- CreateTable
CREATE TABLE "supervisi_jenis" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "perlu_mapel_rombel" BOOLEAN NOT NULL DEFAULT false,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "supervisi_jenis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_instrumen_seri" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis_id" INTEGER NOT NULL,
    "peran_sasaran" "KodePeran" NOT NULL,

    CONSTRAINT "supervisi_instrumen_seri_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_instrumen" (
    "id" SERIAL NOT NULL,
    "seri_id" INTEGER NOT NULL,
    "versi" INTEGER NOT NULL,
    "tahun_ajaran_id" INTEGER NOT NULL,
    "skala_maks" INTEGER NOT NULL DEFAULT 4,
    "status" "StatusInstrumen" NOT NULL DEFAULT 'DRAF',
    "dibuat_oleh" UUID NOT NULL,
    "diterbitkan_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisi_instrumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_aspek" (
    "id" SERIAL NOT NULL,
    "instrumen_id" INTEGER NOT NULL,
    "urutan" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "bobot" DECIMAL(6,2) NOT NULL DEFAULT 1,

    CONSTRAINT "supervisi_aspek_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_indikator" (
    "id" SERIAL NOT NULL,
    "aspek_id" INTEGER NOT NULL,
    "urutan" INTEGER NOT NULL,
    "uraian" TEXT NOT NULL,
    "bobot" DECIMAL(6,2) NOT NULL DEFAULT 1,

    CONSTRAINT "supervisi_indikator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_deskriptor" (
    "id" SERIAL NOT NULL,
    "indikator_id" INTEGER NOT NULL,
    "skor" INTEGER NOT NULL,
    "uraian" TEXT NOT NULL,

    CONSTRAINT "supervisi_deskriptor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi" (
    "id" SERIAL NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "jenis_id" INTEGER NOT NULL,
    "instrumen_id" INTEGER NOT NULL,
    "subjek_id" UUID NOT NULL,
    "peran_subjek" "KodePeran" NOT NULL,
    "penilai_id" UUID NOT NULL,
    "pengampu_id" INTEGER,
    "jurusan_id" INTEGER,
    "mulai" TIMESTAMPTZ NOT NULL,
    "selesai" TIMESTAMPTZ NOT NULL,
    "status" "StatusSupervisi" NOT NULL DEFAULT 'DIJADWALKAN',
    "dijadwalkan_oleh" UUID NOT NULL,
    "dikunci_at" TIMESTAMPTZ,
    "dikunci_oleh" UUID,
    "jumlah_buka_kunci" INTEGER NOT NULL DEFAULT 0,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "supervisi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_skor" (
    "id" SERIAL NOT NULL,
    "supervisi_id" INTEGER NOT NULL,
    "indikator_id" INTEGER NOT NULL,
    "skor" INTEGER NOT NULL,
    "catatan" TEXT,
    "diubah_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisi_skor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_hasil" (
    "supervisi_id" INTEGER NOT NULL,
    "kesimpulan" TEXT NOT NULL DEFAULT '',
    "kekuatan" TEXT NOT NULL DEFAULT '',
    "area_perbaikan" TEXT NOT NULL DEFAULT '',
    "skor_akhir" DECIMAL(5,2),
    "persen" DECIMAL(5,2),
    "kategori" TEXT,
    "ambang_snapshot" JSONB,
    "diubah_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisi_hasil_pkey" PRIMARY KEY ("supervisi_id")
);

-- CreateTable
CREATE TABLE "supervisi_catatan_waka" (
    "id" SERIAL NOT NULL,
    "supervisi_id" INTEGER NOT NULL,
    "indikator_id" INTEGER,
    "penulis_id" UUID NOT NULL,
    "isi" TEXT NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisi_catatan_waka_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_rtl" (
    "id" SERIAL NOT NULL,
    "supervisi_id" INTEGER NOT NULL,
    "uraian" TEXT NOT NULL,
    "tenggat" DATE NOT NULL,
    "status" "StatusRtl" NOT NULL DEFAULT 'DIRENCANAKAN',
    "dibuat_oleh" UUID NOT NULL,
    "diverifikasi_oleh" UUID,
    "diverifikasi_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "supervisi_rtl_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_rtl_tanggapan" (
    "id" SERIAL NOT NULL,
    "rtl_id" INTEGER NOT NULL,
    "penulis_id" UUID NOT NULL,
    "isi" TEXT NOT NULL,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisi_rtl_tanggapan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supervisi_log" (
    "id" BIGSERIAL NOT NULL,
    "supervisi_id" INTEGER,
    "rtl_id" INTEGER,
    "aksi" TEXT NOT NULL,
    "aktor_id" UUID NOT NULL,
    "peran_aktor" "KodePeran" NOT NULL,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "alasan" TEXT,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supervisi_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "supervisi_jenis_kode_key" ON "supervisi_jenis"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "supervisi_instrumen_seri_id_versi_key" ON "supervisi_instrumen"("seri_id", "versi");

-- CreateIndex
CREATE UNIQUE INDEX "supervisi_aspek_instrumen_id_urutan_key" ON "supervisi_aspek"("instrumen_id", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "supervisi_indikator_aspek_id_urutan_key" ON "supervisi_indikator"("aspek_id", "urutan");

-- CreateIndex
CREATE UNIQUE INDEX "supervisi_deskriptor_indikator_id_skor_key" ON "supervisi_deskriptor"("indikator_id", "skor");

-- CreateIndex
CREATE INDEX "supervisi_semester_id_status_idx" ON "supervisi"("semester_id", "status");

-- CreateIndex
CREATE INDEX "supervisi_penilai_id_mulai_idx" ON "supervisi"("penilai_id", "mulai");

-- CreateIndex
CREATE INDEX "supervisi_subjek_id_mulai_idx" ON "supervisi"("subjek_id", "mulai");

-- CreateIndex
CREATE INDEX "supervisi_jurusan_id_idx" ON "supervisi"("jurusan_id");

-- CreateIndex
CREATE UNIQUE INDEX "supervisi_skor_supervisi_id_indikator_id_key" ON "supervisi_skor"("supervisi_id", "indikator_id");

-- CreateIndex
CREATE INDEX "supervisi_catatan_waka_supervisi_id_dibuat_at_idx" ON "supervisi_catatan_waka"("supervisi_id", "dibuat_at");

-- CreateIndex
CREATE INDEX "supervisi_rtl_supervisi_id_idx" ON "supervisi_rtl"("supervisi_id");

-- CreateIndex
CREATE INDEX "supervisi_rtl_status_tenggat_idx" ON "supervisi_rtl"("status", "tenggat");

-- CreateIndex
CREATE INDEX "supervisi_rtl_tanggapan_rtl_id_dibuat_at_idx" ON "supervisi_rtl_tanggapan"("rtl_id", "dibuat_at");

-- CreateIndex
CREATE INDEX "supervisi_log_supervisi_id_dibuat_at_idx" ON "supervisi_log"("supervisi_id", "dibuat_at");

-- CreateIndex
CREATE INDEX "supervisi_log_dibuat_at_idx" ON "supervisi_log"("dibuat_at");

-- AddForeignKey
ALTER TABLE "supervisi_instrumen_seri" ADD CONSTRAINT "supervisi_instrumen_seri_jenis_id_fkey" FOREIGN KEY ("jenis_id") REFERENCES "supervisi_jenis"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_instrumen" ADD CONSTRAINT "supervisi_instrumen_seri_id_fkey" FOREIGN KEY ("seri_id") REFERENCES "supervisi_instrumen_seri"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_instrumen" ADD CONSTRAINT "supervisi_instrumen_tahun_ajaran_id_fkey" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "tahun_ajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_aspek" ADD CONSTRAINT "supervisi_aspek_instrumen_id_fkey" FOREIGN KEY ("instrumen_id") REFERENCES "supervisi_instrumen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_indikator" ADD CONSTRAINT "supervisi_indikator_aspek_id_fkey" FOREIGN KEY ("aspek_id") REFERENCES "supervisi_aspek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_deskriptor" ADD CONSTRAINT "supervisi_deskriptor_indikator_id_fkey" FOREIGN KEY ("indikator_id") REFERENCES "supervisi_indikator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_jenis_id_fkey" FOREIGN KEY ("jenis_id") REFERENCES "supervisi_jenis"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_instrumen_id_fkey" FOREIGN KEY ("instrumen_id") REFERENCES "supervisi_instrumen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_subjek_id_fkey" FOREIGN KEY ("subjek_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_penilai_id_fkey" FOREIGN KEY ("penilai_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_pengampu_id_fkey" FOREIGN KEY ("pengampu_id") REFERENCES "pengampu"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_jurusan_id_fkey" FOREIGN KEY ("jurusan_id") REFERENCES "jurusan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_skor" ADD CONSTRAINT "supervisi_skor_supervisi_id_fkey" FOREIGN KEY ("supervisi_id") REFERENCES "supervisi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_skor" ADD CONSTRAINT "supervisi_skor_indikator_id_fkey" FOREIGN KEY ("indikator_id") REFERENCES "supervisi_indikator"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_hasil" ADD CONSTRAINT "supervisi_hasil_supervisi_id_fkey" FOREIGN KEY ("supervisi_id") REFERENCES "supervisi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_catatan_waka" ADD CONSTRAINT "supervisi_catatan_waka_supervisi_id_fkey" FOREIGN KEY ("supervisi_id") REFERENCES "supervisi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_rtl" ADD CONSTRAINT "supervisi_rtl_supervisi_id_fkey" FOREIGN KEY ("supervisi_id") REFERENCES "supervisi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_rtl_tanggapan" ADD CONSTRAINT "supervisi_rtl_tanggapan_rtl_id_fkey" FOREIGN KEY ("rtl_id") REFERENCES "supervisi_rtl"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supervisi_log" ADD CONSTRAINT "supervisi_log_supervisi_id_fkey" FOREIGN KEY ("supervisi_id") REFERENCES "supervisi"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ───────── Aturan integritas Modul Supervisi (Tahap 2) ─────────

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Penilai tidak boleh menilai diri sendiri, dan waktu selesai harus sesudah waktu mulai.
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_bukan_diri_sendiri"
  CHECK ("penilai_id" <> "subjek_id");
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_waktu_valid"
  CHECK ("selesai" > "mulai");

-- 2. Anti-bentrok jadwal penilai maupun subjek (mengabaikan jadwal DIBATALKAN).
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_anti_bentrok_penilai"
  EXCLUDE USING gist ("penilai_id" WITH =, tstzrange("mulai", "selesai") WITH &&)
  WHERE ("status" <> 'DIBATALKAN');
ALTER TABLE "supervisi" ADD CONSTRAINT "supervisi_anti_bentrok_subjek"
  EXCLUDE USING gist ("subjek_id" WITH =, tstzrange("mulai", "selesai") WITH &&)
  WHERE ("status" <> 'DIBATALKAN');

-- 3. Pembukaan kunci wajib disertai alasan tertulis.
ALTER TABLE "supervisi_log" ADD CONSTRAINT "supervisi_log_alasan_buka_kunci"
  CHECK ("aksi" <> 'KUNCI_DIBUKA' OR btrim(coalesce("alasan", '')) <> '');

-- 4. Log audit, catatan Waka, dan tanggapan RTL bersifat append-only (pakai fungsi Tahap 1).
CREATE TRIGGER supervisi_log_append_only BEFORE UPDATE OR DELETE ON "supervisi_log"
  FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();
CREATE TRIGGER supervisi_catatan_waka_append_only BEFORE UPDATE OR DELETE ON "supervisi_catatan_waka"
  FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();
CREATE TRIGGER supervisi_rtl_tanggapan_append_only BEFORE UPDATE OR DELETE ON "supervisi_rtl_tanggapan"
  FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();

-- 5. Instrumen yang sudah TERBIT atau ARSIP tidak dapat diubah isinya.
CREATE FUNCTION cek_instrumen_terbit_tidak_berubah() RETURNS trigger AS $$
DECLARE
  st "StatusInstrumen";
BEGIN
  IF TG_TABLE_NAME = 'supervisi_instrumen' THEN
    IF OLD."status" <> 'DRAF' THEN
      -- Hanya izinkan pergantian status TERBIT -> ARSIP.
      IF NOT (TG_OP = 'UPDATE' AND OLD."status" = 'TERBIT' AND NEW."status" = 'ARSIP'
        AND NEW."seri_id" = OLD."seri_id" AND NEW."versi" = OLD."versi"
        AND NEW."tahun_ajaran_id" = OLD."tahun_ajaran_id" AND NEW."skala_maks" = OLD."skala_maks") THEN
        RAISE EXCEPTION 'Instrumen yang sudah terbit tidak dapat diubah atau dihapus. Gandakan untuk membuat versi baru.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'supervisi_aspek' THEN
    SELECT "status" INTO st FROM "supervisi_instrumen" WHERE "id" = COALESCE(NEW."instrumen_id", OLD."instrumen_id");
  ELSIF TG_TABLE_NAME = 'supervisi_indikator' THEN
    SELECT i."status" INTO st FROM "supervisi_aspek" a
      JOIN "supervisi_instrumen" i ON i."id" = a."instrumen_id"
      WHERE a."id" = COALESCE(NEW."aspek_id", OLD."aspek_id");
  ELSIF TG_TABLE_NAME = 'supervisi_deskriptor' THEN
    SELECT i."status" INTO st FROM "supervisi_indikator" ind
      JOIN "supervisi_aspek" a ON a."id" = ind."aspek_id"
      JOIN "supervisi_instrumen" i ON i."id" = a."instrumen_id"
      WHERE ind."id" = COALESCE(NEW."indikator_id", OLD."indikator_id");
  END IF;

  IF st IS NOT NULL AND st <> 'DRAF' THEN
    RAISE EXCEPTION 'Isi instrumen yang sudah terbit tidak dapat diubah. Gandakan untuk membuat versi baru.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER supervisi_instrumen_immutable BEFORE UPDATE OR DELETE ON "supervisi_instrumen"
  FOR EACH ROW EXECUTE FUNCTION cek_instrumen_terbit_tidak_berubah();
CREATE TRIGGER supervisi_aspek_immutable BEFORE INSERT OR UPDATE OR DELETE ON "supervisi_aspek"
  FOR EACH ROW EXECUTE FUNCTION cek_instrumen_terbit_tidak_berubah();
CREATE TRIGGER supervisi_indikator_immutable BEFORE INSERT OR UPDATE OR DELETE ON "supervisi_indikator"
  FOR EACH ROW EXECUTE FUNCTION cek_instrumen_terbit_tidak_berubah();
CREATE TRIGGER supervisi_deskriptor_immutable BEFORE INSERT OR UPDATE OR DELETE ON "supervisi_deskriptor"
  FOR EACH ROW EXECUTE FUNCTION cek_instrumen_terbit_tidak_berubah();

-- 6. Skor dan hasil tidak dapat diubah saat supervisi berstatus TERKUNCI.
CREATE FUNCTION cek_supervisi_terkunci() RETURNS trigger AS $$
DECLARE
  st "StatusSupervisi";
BEGIN
  SELECT "status" INTO st FROM "supervisi" WHERE "id" = COALESCE(NEW."supervisi_id", OLD."supervisi_id");
  IF st = 'TERKUNCI' THEN
    RAISE EXCEPTION 'Nilai supervisi sudah dikunci dan tidak dapat diubah.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER supervisi_skor_terkunci BEFORE INSERT OR UPDATE OR DELETE ON "supervisi_skor"
  FOR EACH ROW EXECUTE FUNCTION cek_supervisi_terkunci();
CREATE TRIGGER supervisi_hasil_terkunci BEFORE INSERT OR UPDATE OR DELETE ON "supervisi_hasil"
  FOR EACH ROW EXECUTE FUNCTION cek_supervisi_terkunci();
