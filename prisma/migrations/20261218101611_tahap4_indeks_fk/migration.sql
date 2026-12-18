-- CreateIndex
CREATE INDEX "berhalangan_jam_jadwal_slot_id_idx" ON "berhalangan_jam"("jadwal_slot_id");

-- CreateIndex
CREATE INDEX "guru_jurusan_induk_id_idx" ON "guru"("jurusan_induk_id");

-- CreateIndex
CREATE INDEX "jadwal_slot_guru_id_idx" ON "jadwal_slot"("guru_id");

-- CreateIndex
CREATE INDEX "jadwal_slot_rombel_id_idx" ON "jadwal_slot"("rombel_id");

-- CreateIndex
CREATE INDEX "jurnal_jadwal_slot_id_idx" ON "jurnal"("jadwal_slot_id");

-- CreateIndex
CREATE INDEX "jurnal_kewajiban_id_idx" ON "jurnal"("kewajiban_id");

-- CreateIndex
CREATE INDEX "laporan_pekerjaan_laporan_terbit_id_idx" ON "laporan_pekerjaan"("laporan_terbit_id");

-- CreateIndex
CREATE INDEX "pengampu_mapel_id_idx" ON "pengampu"("mapel_id");

-- CreateIndex
CREATE INDEX "percobaan_login_waktu_idx" ON "percobaan_login"("waktu");

-- CreateIndex
CREATE INDEX "supervisi_pengampu_id_idx" ON "supervisi"("pengampu_id");

-- CreateIndex
CREATE INDEX "supervisi_instrumen_id_idx" ON "supervisi"("instrumen_id");
