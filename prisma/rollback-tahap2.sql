-- Skrip rollback khusus Tahap 2 (hanya menghapus objek modul Supervisi; data Tahap 1 tetap utuh).
-- WAJIB backup dulu sebelum menjalankan. Hanya dipakai bila migrasi Tahap 2 perlu dibatalkan.
BEGIN;

DROP TABLE IF EXISTS "supervisi_log" CASCADE;
DROP TABLE IF EXISTS "supervisi_rtl_tanggapan" CASCADE;
DROP TABLE IF EXISTS "supervisi_rtl" CASCADE;
DROP TABLE IF EXISTS "supervisi_catatan_waka" CASCADE;
DROP TABLE IF EXISTS "supervisi_hasil" CASCADE;
DROP TABLE IF EXISTS "supervisi_skor" CASCADE;
DROP TABLE IF EXISTS "supervisi" CASCADE;
DROP TABLE IF EXISTS "supervisi_deskriptor" CASCADE;
DROP TABLE IF EXISTS "supervisi_indikator" CASCADE;
DROP TABLE IF EXISTS "supervisi_aspek" CASCADE;
DROP TABLE IF EXISTS "supervisi_instrumen" CASCADE;
DROP TABLE IF EXISTS "supervisi_instrumen_seri" CASCADE;
DROP TABLE IF EXISTS "supervisi_jenis" CASCADE;
DROP TABLE IF EXISTS "pengaturan" CASCADE;

DROP FUNCTION IF EXISTS cek_supervisi_terkunci();
DROP FUNCTION IF EXISTS cek_instrumen_terbit_tidak_berubah();

DROP TYPE IF EXISTS "StatusRtl";
DROP TYPE IF EXISTS "StatusSupervisi";
DROP TYPE IF EXISTS "StatusInstrumen";

DELETE FROM "_prisma_migrations" WHERE migration_name LIKE '%tahap2_supervisi%';

COMMIT;
