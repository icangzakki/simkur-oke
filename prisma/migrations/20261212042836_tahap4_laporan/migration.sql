-- CreateEnum
CREATE TYPE "FormatLaporan" AS ENUM ('PDF', 'XLSX');

-- CreateEnum
CREATE TYPE "ModeLaporan" AS ENUM ('DRAF', 'TERBIT');

-- CreateEnum
CREATE TYPE "StatusPekerjaanLaporan" AS ENUM ('MENUNGGU', 'DIPROSES', 'SIAP', 'GAGAL');

-- CreateEnum
CREATE TYPE "StatusDokumenTerbit" AS ENUM ('AKTIF', 'DIGANTIKAN');

-- CreateEnum
CREATE TYPE "UkuranKertas" AS ENUM ('A4', 'F4');

-- CreateEnum
CREATE TYPE "OrientasiKertas" AS ENUM ('PORTRAIT', 'LANDSCAPE');

-- CreateTable
CREATE TABLE "laporan_pengaturan_dokumen" (
    "id" SERIAL NOT NULL,
    "tahun_ajaran_id" INTEGER NOT NULL,
    "nama_sekolah" TEXT NOT NULL DEFAULT 'SMK Negeri Contoh',
    "kode_sekolah" TEXT NOT NULL DEFAULT 'SMK',
    "alamat" TEXT NOT NULL DEFAULT 'Jl. Pendidikan No. 1',
    "kontak" TEXT NOT NULL DEFAULT 'Telp. (0511) 000000 · Email: info@sekolah.sch.id',
    "kota_tempat" TEXT NOT NULL DEFAULT 'Banjarmasin',
    "logo_kunci" TEXT,
    "kop_gambar_kunci" TEXT,
    "nama_kepsek" TEXT NOT NULL DEFAULT 'Kepala Sekolah',
    "nip_kepsek" TEXT NOT NULL DEFAULT '-',
    "nama_waka" TEXT NOT NULL DEFAULT 'Waka Kurikulum',
    "nip_waka" TEXT NOT NULL DEFAULT '-',
    "pola_nomor" TEXT NOT NULL DEFAULT '{urut:3}/{kode}/{bulan_romawi}/{tahun}',
    "reset_nomor" TEXT NOT NULL DEFAULT 'TAHUN',
    "ukuran_kertas" "UkuranKertas" NOT NULL DEFAULT 'A4',
    "margin_mm" JSONB NOT NULL DEFAULT '{"atas":18,"bawah":18,"kiri":20,"kanan":15}',
    "font_resmi" TEXT NOT NULL DEFAULT 'Liberation Serif',
    "diubah_oleh" UUID,
    "diubah_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "laporan_pengaturan_dokumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laporan_ttd_kajur" (
    "id" SERIAL NOT NULL,
    "pengaturan_id" INTEGER NOT NULL,
    "jurusan_id" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "nip" TEXT NOT NULL DEFAULT '-',

    CONSTRAINT "laporan_ttd_kajur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laporan_penomoran" (
    "id" SERIAL NOT NULL,
    "kode_laporan" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "bulan" INTEGER NOT NULL DEFAULT 0,
    "nomor_terakhir" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "laporan_penomoran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laporan_pekerjaan" (
    "id" UUID NOT NULL,
    "kode_laporan" TEXT NOT NULL,
    "format" "FormatLaporan" NOT NULL,
    "mode" "ModeLaporan" NOT NULL DEFAULT 'DRAF',
    "parameter" JSONB NOT NULL,
    "status" "StatusPekerjaanLaporan" NOT NULL DEFAULT 'MENUNGGU',
    "galat" TEXT,
    "kunci_berkas" TEXT,
    "nama_berkas" TEXT,
    "mime" TEXT,
    "ukuran_byte" INTEGER,
    "sha256" TEXT,
    "laporan_terbit_id" UUID,
    "dibuat_oleh" UUID NOT NULL,
    "peran_pembuat" "KodePeran" NOT NULL,
    "mulai_at" TIMESTAMPTZ,
    "selesai_at" TIMESTAMPTZ,
    "kedaluwarsa_at" TIMESTAMPTZ,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "laporan_pekerjaan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laporan_terbit" (
    "id" UUID NOT NULL,
    "kode_laporan" TEXT NOT NULL,
    "grup_kunci" TEXT NOT NULL,
    "versi_revisi" INTEGER NOT NULL DEFAULT 1,
    "nomor_resmi" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "parameter" JSONB NOT NULL,
    "data_snapshot" JSONB NOT NULL,
    "pengaturan_snapshot" JSONB NOT NULL,
    "status" "StatusDokumenTerbit" NOT NULL DEFAULT 'AKTIF',
    "digantikan_oleh" UUID,
    "kunci_pdf" TEXT NOT NULL,
    "nama_berkas" TEXT NOT NULL,
    "ukuran_byte" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "cakupan_jurusan_id" INTEGER,
    "cakupan_guru_id" UUID,
    "memuat_uraian_sensitif" BOOLEAN NOT NULL DEFAULT false,
    "diterbitkan_oleh" UUID NOT NULL,
    "diterbitkan_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "laporan_terbit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laporan_log" (
    "id" BIGSERIAL NOT NULL,
    "aksi" TEXT NOT NULL,
    "kode_laporan" TEXT NOT NULL,
    "format" TEXT,
    "parameter" JSONB,
    "pekerjaan_id" UUID,
    "laporan_terbit_id" UUID,
    "aktor_id" UUID NOT NULL,
    "peran_aktor" "KodePeran" NOT NULL,
    "ip" TEXT,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "laporan_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "laporan_pengaturan_dokumen_tahun_ajaran_id_key" ON "laporan_pengaturan_dokumen"("tahun_ajaran_id");

-- CreateIndex
CREATE UNIQUE INDEX "laporan_ttd_kajur_pengaturan_id_jurusan_id_key" ON "laporan_ttd_kajur"("pengaturan_id", "jurusan_id");

-- CreateIndex
CREATE UNIQUE INDEX "laporan_penomoran_kode_laporan_tahun_bulan_key" ON "laporan_penomoran"("kode_laporan", "tahun", "bulan");

-- CreateIndex
CREATE INDEX "laporan_pekerjaan_dibuat_oleh_dibuat_at_idx" ON "laporan_pekerjaan"("dibuat_oleh", "dibuat_at");

-- CreateIndex
CREATE INDEX "laporan_pekerjaan_status_dibuat_at_idx" ON "laporan_pekerjaan"("status", "dibuat_at");

-- CreateIndex
CREATE UNIQUE INDEX "laporan_terbit_nomor_resmi_key" ON "laporan_terbit"("nomor_resmi");

-- CreateIndex
CREATE UNIQUE INDEX "laporan_terbit_kunci_pdf_key" ON "laporan_terbit"("kunci_pdf");

-- CreateIndex
CREATE INDEX "laporan_terbit_kode_laporan_diterbitkan_at_idx" ON "laporan_terbit"("kode_laporan", "diterbitkan_at");

-- CreateIndex
CREATE INDEX "laporan_terbit_cakupan_jurusan_id_idx" ON "laporan_terbit"("cakupan_jurusan_id");

-- CreateIndex
CREATE INDEX "laporan_terbit_cakupan_guru_id_idx" ON "laporan_terbit"("cakupan_guru_id");

-- CreateIndex
CREATE UNIQUE INDEX "laporan_terbit_grup_kunci_versi_revisi_key" ON "laporan_terbit"("grup_kunci", "versi_revisi");

-- CreateIndex
CREATE INDEX "laporan_log_dibuat_at_idx" ON "laporan_log"("dibuat_at");

-- CreateIndex
CREATE INDEX "laporan_log_aktor_id_dibuat_at_idx" ON "laporan_log"("aktor_id", "dibuat_at");

-- AddForeignKey
ALTER TABLE "laporan_pengaturan_dokumen" ADD CONSTRAINT "laporan_pengaturan_dokumen_tahun_ajaran_id_fkey" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "tahun_ajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laporan_ttd_kajur" ADD CONSTRAINT "laporan_ttd_kajur_pengaturan_id_fkey" FOREIGN KEY ("pengaturan_id") REFERENCES "laporan_pengaturan_dokumen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laporan_ttd_kajur" ADD CONSTRAINT "laporan_ttd_kajur_jurusan_id_fkey" FOREIGN KEY ("jurusan_id") REFERENCES "jurusan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laporan_pekerjaan" ADD CONSTRAINT "laporan_pekerjaan_laporan_terbit_id_fkey" FOREIGN KEY ("laporan_terbit_id") REFERENCES "laporan_terbit"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ───────── Aturan integritas Modul Pusat Laporan & Cetak (Tahap 4) ─────────

-- 1. Log pembuatan & unduh laporan bersifat append-only (pakai fungsi Tahap 1).
CREATE TRIGGER laporan_log_append_only BEFORE UPDATE OR DELETE ON "laporan_log"
  FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();

-- 2. Dokumen terbit bersifat abadi: tidak boleh dihapus atau diubah isinya.
-- Satu-satunya UPDATE yang diizinkan adalah menandai status AKTIF -> DIGANTIKAN beserta digantikan_oleh.
CREATE FUNCTION cek_laporan_terbit_abadi() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Dokumen laporan yang sudah diterbitkan tidak dapat dihapus.';
  END IF;
  IF OLD."status" = 'AKTIF' AND NEW."status" = 'DIGANTIKAN'
     AND NEW."nomor_resmi" = OLD."nomor_resmi"
     AND NEW."kunci_pdf" = OLD."kunci_pdf"
     AND NEW."sha256" = OLD."sha256"
     AND NEW."versi_revisi" = OLD."versi_revisi"
     AND NEW."data_snapshot"::text = OLD."data_snapshot"::text
     AND NEW."pengaturan_snapshot"::text = OLD."pengaturan_snapshot"::text THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Dokumen laporan yang sudah diterbitkan bersifat abadi dan tidak dapat diubah isinya.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER laporan_terbit_abadi BEFORE UPDATE OR DELETE ON "laporan_terbit"
  FOR EACH ROW EXECUTE FUNCTION cek_laporan_terbit_abadi();
