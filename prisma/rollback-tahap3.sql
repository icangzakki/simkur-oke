-- Skrip rollback khusus Tahap 3 (hanya menghapus objek modul Jurnal & Pengganti; data Tahap 1 & 2 tetap utuh).
-- WAJIB backup dulu sebelum menjalankan.
BEGIN;

DROP TABLE IF EXISTS "jurnal_log" CASCADE;
DROP TABLE IF EXISTS "jurnal" CASCADE;
DROP TABLE IF EXISTS "penugasan_pengganti" CASCADE;
DROP TABLE IF EXISTS "berhalangan_jam" CASCADE;
DROP TABLE IF EXISTS "berhalangan" CASCADE;
DROP TABLE IF EXISTS "piket_jadwal" CASCADE;
DROP TABLE IF EXISTS "kalender_hari" CASCADE;
DROP TABLE IF EXISTS "jadwal_slot" CASCADE;
DROP TABLE IF EXISTS "jadwal_versi" CASCADE;

DROP TYPE IF EXISTS "StatusPenugasanPengganti";
DROP TYPE IF EXISTS "StatusJamBerhalangan";
DROP TYPE IF EXISTS "KategoriBerhalangan";
DROP TYPE IF EXISTS "KategoriKendalaKbm";
DROP TYPE IF EXISTS "StatusJurnal";
DROP TYPE IF EXISTS "JenisHariKalender";

DELETE FROM "_prisma_migrations" WHERE migration_name LIKE '%tahap3_jurnal%';

COMMIT;
