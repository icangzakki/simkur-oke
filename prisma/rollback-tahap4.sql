-- Skrip rollback khusus Tahap 4 (hanya menghapus objek Pusat Laporan & Cetak; data Tahap 1-3 tetap utuh).
-- WAJIB backup dulu sebelum menjalankan.
BEGIN;

DROP TABLE IF EXISTS "laporan_log" CASCADE;
DROP TABLE IF EXISTS "laporan_pekerjaan" CASCADE;
DROP TABLE IF EXISTS "laporan_terbit" CASCADE;
DROP TABLE IF EXISTS "laporan_penomoran" CASCADE;
DROP TABLE IF EXISTS "laporan_ttd_kajur" CASCADE;
DROP TABLE IF EXISTS "laporan_pengaturan_dokumen" CASCADE;

DROP FUNCTION IF EXISTS cek_laporan_terbit_abadi();

DROP TYPE IF EXISTS "OrientasiKertas";
DROP TYPE IF EXISTS "UkuranKertas";
DROP TYPE IF EXISTS "StatusDokumenTerbit";
DROP TYPE IF EXISTS "StatusPekerjaanLaporan";
DROP TYPE IF EXISTS "ModeLaporan";
DROP TYPE IF EXISTS "FormatLaporan";

DELETE FROM "_prisma_migrations" WHERE migration_name LIKE '%tahap4_laporan%';

COMMIT;
