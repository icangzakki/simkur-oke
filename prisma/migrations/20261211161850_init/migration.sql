-- CreateEnum
CREATE TYPE "KodePeran" AS ENUM ('KEPSEK', 'WAKA_KURIKULUM', 'KAJUR', 'GURU', 'ADMIN');

-- CreateEnum
CREATE TYPE "JenisSemester" AS ENUM ('GANJIL', 'GENAP');

-- CreateEnum
CREATE TYPE "StatusKewajiban" AS ENUM ('BELUM', 'DIAJUKAN', 'TELAAH_KAJUR', 'VERIFIKASI_WAKA', 'MENUNGGU_PENGESAHAN', 'DISAHKAN', 'REVISI');

-- CreateTable
CREATE TABLE "pengguna" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nip" TEXT,
    "password_hash" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "wajib_ganti_password" BOOLEAN NOT NULL DEFAULT false,
    "dibuat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "peran" (
    "id" SERIAL NOT NULL,
    "kode" "KodePeran" NOT NULL,
    "nama" TEXT NOT NULL,

    CONSTRAINT "peran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "peran_pengguna" (
    "id" SERIAL NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "peran_id" INTEGER NOT NULL,
    "jurusan_id" INTEGER,

    CONSTRAINT "peran_pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "percobaan_login" (
    "id" BIGSERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "berhasil" BOOLEAN NOT NULL,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "percobaan_login_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jurusan" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,

    CONSTRAINT "jurusan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tahun_ajaran" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "tahun_ajaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "semester" (
    "id" SERIAL NOT NULL,
    "tahun_ajaran_id" INTEGER NOT NULL,
    "jenis" "JenisSemester" NOT NULL,
    "mulai" DATE,
    "selesai" DATE,
    "aktif" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "semester_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mapel" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kelompok" TEXT NOT NULL DEFAULT 'Umum',
    "jurusan_id" INTEGER,

    CONSTRAINT "mapel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rombel" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "tingkat" INTEGER NOT NULL,
    "jurusan_id" INTEGER NOT NULL,
    "tahun_ajaran_id" INTEGER NOT NULL,

    CONSTRAINT "rombel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guru" (
    "pengguna_id" UUID NOT NULL,
    "nuptk" TEXT,
    "jurusan_induk_id" INTEGER,

    CONSTRAINT "guru_pkey" PRIMARY KEY ("pengguna_id")
);

-- CreateTable
CREATE TABLE "pengampu" (
    "id" SERIAL NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "guru_id" UUID NOT NULL,
    "mapel_id" INTEGER NOT NULL,
    "rombel_id" INTEGER NOT NULL,

    CONSTRAINT "pengampu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jenis_dokumen" (
    "id" SERIAL NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,

    CONSTRAINT "jenis_dokumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dokumen_wajib" (
    "id" SERIAL NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "jenis_dokumen_id" INTEGER NOT NULL,
    "tenggat" TIMESTAMPTZ NOT NULL,
    "ditetapkan_oleh" UUID,

    CONSTRAINT "dokumen_wajib_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kewajiban" (
    "id" SERIAL NOT NULL,
    "pengampu_id" INTEGER NOT NULL,
    "dokumen_wajib_id" INTEGER NOT NULL,
    "status" "StatusKewajiban" NOT NULL DEFAULT 'BELUM',
    "versi_terkini_id" INTEGER,
    "diajukan_at" TIMESTAMPTZ,
    "status_diubah_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kewajiban_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "versi_dokumen" (
    "id" SERIAL NOT NULL,
    "kewajiban_id" INTEGER NOT NULL,
    "nomor_versi" INTEGER NOT NULL,
    "nama_asli" TEXT NOT NULL,
    "kunci_penyimpanan" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran_byte" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "diunggah_oleh" UUID NOT NULL,
    "diunggah_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "versi_dokumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_status" (
    "id" BIGSERIAL NOT NULL,
    "kewajiban_id" INTEGER NOT NULL,
    "versi_id" INTEGER,
    "dari_status" "StatusKewajiban" NOT NULL,
    "ke_status" "StatusKewajiban" NOT NULL,
    "aktor_id" UUID NOT NULL,
    "peran_aktor" "KodePeran" NOT NULL,
    "catatan" TEXT,
    "dibuat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_akses_berkas" (
    "id" BIGSERIAL NOT NULL,
    "versi_id" INTEGER NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,

    CONSTRAINT "log_akses_berkas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_impor" (
    "id" SERIAL NOT NULL,
    "jenis" TEXT NOT NULL,
    "oleh" UUID NOT NULL,
    "baris_ok" INTEGER NOT NULL,
    "baris_gagal" INTEGER NOT NULL,
    "dibuat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_impor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_email_key" ON "pengguna"("email");

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_nip_key" ON "pengguna"("nip");

-- CreateIndex
CREATE UNIQUE INDEX "peran_kode_key" ON "peran"("kode");

-- CreateIndex
CREATE INDEX "peran_pengguna_pengguna_id_idx" ON "peran_pengguna"("pengguna_id");

-- CreateIndex
CREATE INDEX "percobaan_login_email_waktu_idx" ON "percobaan_login"("email", "waktu");

-- CreateIndex
CREATE INDEX "percobaan_login_ip_waktu_idx" ON "percobaan_login"("ip", "waktu");

-- CreateIndex
CREATE UNIQUE INDEX "jurusan_kode_key" ON "jurusan"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "tahun_ajaran_nama_key" ON "tahun_ajaran"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "semester_tahun_ajaran_id_jenis_key" ON "semester"("tahun_ajaran_id", "jenis");

-- CreateIndex
CREATE UNIQUE INDEX "mapel_kode_key" ON "mapel"("kode");

-- CreateIndex
CREATE INDEX "rombel_jurusan_id_idx" ON "rombel"("jurusan_id");

-- CreateIndex
CREATE UNIQUE INDEX "rombel_tahun_ajaran_id_nama_key" ON "rombel"("tahun_ajaran_id", "nama");

-- CreateIndex
CREATE INDEX "pengampu_guru_id_semester_id_idx" ON "pengampu"("guru_id", "semester_id");

-- CreateIndex
CREATE INDEX "pengampu_rombel_id_idx" ON "pengampu"("rombel_id");

-- CreateIndex
CREATE UNIQUE INDEX "pengampu_semester_id_mapel_id_rombel_id_key" ON "pengampu"("semester_id", "mapel_id", "rombel_id");

-- CreateIndex
CREATE UNIQUE INDEX "jenis_dokumen_kode_key" ON "jenis_dokumen"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "dokumen_wajib_semester_id_jenis_dokumen_id_key" ON "dokumen_wajib"("semester_id", "jenis_dokumen_id");

-- CreateIndex
CREATE INDEX "kewajiban_status_idx" ON "kewajiban"("status");

-- CreateIndex
CREATE INDEX "kewajiban_dokumen_wajib_id_status_idx" ON "kewajiban"("dokumen_wajib_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "kewajiban_pengampu_id_dokumen_wajib_id_key" ON "kewajiban"("pengampu_id", "dokumen_wajib_id");

-- CreateIndex
CREATE UNIQUE INDEX "versi_dokumen_kunci_penyimpanan_key" ON "versi_dokumen"("kunci_penyimpanan");

-- CreateIndex
CREATE UNIQUE INDEX "versi_dokumen_kewajiban_id_nomor_versi_key" ON "versi_dokumen"("kewajiban_id", "nomor_versi");

-- CreateIndex
CREATE INDEX "log_status_kewajiban_id_dibuat_at_idx" ON "log_status"("kewajiban_id", "dibuat_at");

-- AddForeignKey
ALTER TABLE "peran_pengguna" ADD CONSTRAINT "peran_pengguna_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "peran_pengguna" ADD CONSTRAINT "peran_pengguna_peran_id_fkey" FOREIGN KEY ("peran_id") REFERENCES "peran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "peran_pengguna" ADD CONSTRAINT "peran_pengguna_jurusan_id_fkey" FOREIGN KEY ("jurusan_id") REFERENCES "jurusan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semester" ADD CONSTRAINT "semester_tahun_ajaran_id_fkey" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "tahun_ajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mapel" ADD CONSTRAINT "mapel_jurusan_id_fkey" FOREIGN KEY ("jurusan_id") REFERENCES "jurusan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rombel" ADD CONSTRAINT "rombel_jurusan_id_fkey" FOREIGN KEY ("jurusan_id") REFERENCES "jurusan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rombel" ADD CONSTRAINT "rombel_tahun_ajaran_id_fkey" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "tahun_ajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guru" ADD CONSTRAINT "guru_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guru" ADD CONSTRAINT "guru_jurusan_induk_id_fkey" FOREIGN KEY ("jurusan_induk_id") REFERENCES "jurusan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengampu" ADD CONSTRAINT "pengampu_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengampu" ADD CONSTRAINT "pengampu_guru_id_fkey" FOREIGN KEY ("guru_id") REFERENCES "guru"("pengguna_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengampu" ADD CONSTRAINT "pengampu_mapel_id_fkey" FOREIGN KEY ("mapel_id") REFERENCES "mapel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengampu" ADD CONSTRAINT "pengampu_rombel_id_fkey" FOREIGN KEY ("rombel_id") REFERENCES "rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen_wajib" ADD CONSTRAINT "dokumen_wajib_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen_wajib" ADD CONSTRAINT "dokumen_wajib_jenis_dokumen_id_fkey" FOREIGN KEY ("jenis_dokumen_id") REFERENCES "jenis_dokumen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kewajiban" ADD CONSTRAINT "kewajiban_pengampu_id_fkey" FOREIGN KEY ("pengampu_id") REFERENCES "pengampu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kewajiban" ADD CONSTRAINT "kewajiban_dokumen_wajib_id_fkey" FOREIGN KEY ("dokumen_wajib_id") REFERENCES "dokumen_wajib"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versi_dokumen" ADD CONSTRAINT "versi_dokumen_kewajiban_id_fkey" FOREIGN KEY ("kewajiban_id") REFERENCES "kewajiban"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "log_status" ADD CONSTRAINT "log_status_kewajiban_id_fkey" FOREIGN KEY ("kewajiban_id") REFERENCES "kewajiban"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ───────── Aturan integritas tambahan (tidak terwakili di schema.prisma) ─────────

-- Satu peran per pengguna per cakupan jurusan (NULL dianggap sama).
CREATE UNIQUE INDEX "peran_pengguna_unik" ON "peran_pengguna" ("pengguna_id", "peran_id", "jurusan_id") NULLS NOT DISTINCT;

-- Hanya satu semester dan satu tahun ajaran aktif.
CREATE UNIQUE INDEX "semester_satu_aktif" ON "semester" ("aktif") WHERE "aktif";
CREATE UNIQUE INDEX "tahun_ajaran_satu_aktif" ON "tahun_ajaran" ("aktif") WHERE "aktif";

-- Catatan wajib saat dokumen dikembalikan ke REVISI.
ALTER TABLE "log_status" ADD CONSTRAINT "log_status_catatan_revisi"
  CHECK ("ke_status" <> 'REVISI' OR btrim(coalesce("catatan", '')) <> '');

-- Log status dan versi dokumen tidak boleh diubah atau dihapus.
CREATE FUNCTION tolak_ubah_hapus() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Tabel % bersifat append-only: data tidak boleh diubah atau dihapus.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER log_status_append_only BEFORE UPDATE OR DELETE ON "log_status"
  FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();
CREATE TRIGGER versi_dokumen_append_only BEFORE UPDATE OR DELETE ON "versi_dokumen"
  FOR EACH ROW EXECUTE FUNCTION tolak_ubah_hapus();
