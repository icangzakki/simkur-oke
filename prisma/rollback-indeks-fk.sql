-- Rollback migrasi 20261218101611_tahap4_indeks_fk (hanya menghapus indeks; data tidak tersentuh).
DROP INDEX IF EXISTS "berhalangan_jam_jadwal_slot_id_idx";
DROP INDEX IF EXISTS "guru_jurusan_induk_id_idx";
DROP INDEX IF EXISTS "jadwal_slot_guru_id_idx";
DROP INDEX IF EXISTS "jadwal_slot_rombel_id_idx";
DROP INDEX IF EXISTS "jurnal_jadwal_slot_id_idx";
DROP INDEX IF EXISTS "jurnal_kewajiban_id_idx";
DROP INDEX IF EXISTS "laporan_pekerjaan_laporan_terbit_id_idx";
DROP INDEX IF EXISTS "pengampu_mapel_id_idx";
DROP INDEX IF EXISTS "percobaan_login_waktu_idx";
DROP INDEX IF EXISTS "supervisi_pengampu_id_idx";
DROP INDEX IF EXISTS "supervisi_instrumen_id_idx";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261218101611_tahap4_indeks_fk';
