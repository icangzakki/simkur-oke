import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

if (!process.env.DATABASE_URL?.includes("simkur_test")) {
  throw new Error("Tes jurnal hanya boleh dijalankan pada database simkur_test. Gunakan: npm test");
}
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "simkur-jurnal-"));

let pelaku: Awaited<ReturnType<typeof konteks>> | null = null;
vi.mock("@/server/session", () => ({ getPengguna: async () => pelaku }));

import { db } from "@/server/db";
import { geserHari, tanggalWita, witaKeInstant, ymdKeDate } from "@/lib/wita";
import { imporJadwalCsv } from "@/modules/jurnal/jadwal";
import { batasWaktuJurnal, simpanKalenderHari } from "@/modules/jurnal/kalender";
import { isPiketPadaTanggal, tetapkanPiket } from "@/modules/jurnal/piket";
import { bolehLihatJurnal, bukaKunciJurnal, daftarSlotBelumDiisiGuru, jurnalTerkunci, simpanAtauKirimJurnal } from "@/modules/jurnal/jurnal";
import { ambilBerhalanganTanggal, cariGuruKosong, laporBerhalangan, responsPengganti, tetapkanPengganti } from "@/modules/jurnal/berhalangan";
import { hitungRekapJurnal } from "@/modules/jurnal/rekap";
import { buatJadwalSupervisi } from "@/modules/supervisi/jadwal";
import { PATCH as patchJurnalDraf } from "@/app/api/jurnal/draf/route";
import { POST as postBerhalangan } from "@/app/api/berhalangan/route";
import { GET as getLampiran } from "@/app/api/berhalangan/[id]/lampiran/route";

async function konteks(email: string) {
  const p = await db.pengguna.findUniqueOrThrow({ where: { email: `${email}@contoh.sch.id` }, include: { peran: { include: { peran: true } } } });
  return {
    id: p.id, nama: p.nama, email: p.email, wajibGantiPassword: false,
    peran: [...new Set(p.peran.map((x) => x.peran.kode))],
    jurusanKajur: p.peran.filter((x) => x.peran.kode === "KAJUR" && x.jurusanId).map((x) => x.jurusanId as number),
  };
}
const sebagai = async (email: string | null) => { pelaku = email ? await konteks(email) : null; return pelaku!; };

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");

afterAll(() => db.$disconnect());
beforeAll(() => { pelaku = null; });

describe("Tahap 3: impor jadwal berversi, hari libur, dan batas waktu WITA", () => {
  it("impor CSV jadwal memvalidasi per baris dan membuat versi baru tanpa menimpa versi lama", async () => {
    const sem = await db.semester.findFirstOrThrow({ where: { aktif: true } });
    const waka = await konteks("waka");

    const csvSalah = [
      "hari,jam_ke,jam_mulai,jam_selesai,email_guru,kode_mapel,nama_rombel,ruang",
      "Senin,1,07:30,09:00,tidakada@contoh.sch.id,MTK,X TKJ 1,R.1",
      "Senin,1,09:00,08:00,siti@contoh.sch.id,XXX,X TKJ 1,R.1",
    ].join("\n");
    const rSalah = await imporJadwalCsv(waka, { semesterId: sem.id, namaVersi: "V Salah", berlakuMulai: "2025-10-01", teksCsv: csvSalah, terapkan: true });
    expect(rSalah.ok).toBe(false);
    expect(rSalah.galat.length).toBeGreaterThanOrEqual(3);

    const csvOk = [
      "hari,jam_ke,jam_mulai,jam_selesai,email_guru,kode_mapel,nama_rombel,ruang",
      "Senin,1,07:30,09:00,siti@contoh.sch.id,MTK,X TKJ 1,R.201",
      "Senin,2,09:15,10:45,eko@contoh.sch.id,TLJ,XI TKJ 1,Lab 1",
    ].join("\n");
    const rOk = await imporJadwalCsv(waka, { semesterId: sem.id, namaVersi: "Jadwal Revisi Okt", berlakuMulai: "2025-10-06", teksCsv: csvOk, terapkan: true });
    expect(rOk.ok).toBe(true);
    expect(rOk.diterapkan).toBe(true);
    // Versi lama (2025-07-14) tetap ada dan otomatis berlakuSampai 2025-10-05
    const lama = await db.jadwalVersi.findUniqueOrThrow({ where: { semesterId_berlakuMulai: { semesterId: sem.id, berlakuMulai: ymdKeDate("2025-07-14") } } });
    expect(lama.berlakuSampai?.toISOString().slice(0, 10)).toBe("2025-10-05");
  });

  it("hari libur dan tanpa KBM tidak dihitung sebagai 'belum diisi' dan dilewati pada batas waktu +2 hari efektif", async () => {
    const sem = await db.semester.findFirstOrThrow({ where: { aktif: true } });
    const waka = await konteks("waka");
    const siti = await konteks("siti");

    // 2025-09-01 = Senin, 2025-09-02 = Selasa (jadikan LIBUR), 2025-09-03 = Rabu (TANPA_KBM), 2025-09-04 = Kamis (efektif +1), 2025-09-05 = Jumat (efektif +2)
    expect((await simpanKalenderHari(waka, { semesterId: sem.id, tanggal: "2025-09-02", jenis: "LIBUR", keterangan: "Cuti bersama" })).ok).toBe(true);
    expect((await simpanKalenderHari(waka, { semesterId: sem.id, tanggal: "2025-09-03", jenis: "TANPA_KBM", keterangan: "Ujian Tengah Semester" })).ok).toBe(true);

    // Batas waktu untuk Senin 2025-09-01 + 2 hari efektif harus jatuh pada Jumat 2025-09-05 23:59:59 WITA
    const batas = await batasWaktuJurnal(sem.id, "2025-09-01", 2);
    expect(batas.toISOString()).toBe(witaKeInstant("2025-09-05", "23:59", "59").toISOString());

    // Daftar belum diisi untuk rentang 2025-09-02..2025-09-03 (keduanya libur/tanpa KBM) harus KOSONG!
    const belum = await daftarSlotBelumDiisiGuru(siti.id, sem.id, {
      mulai: "2025-09-02", sampai: "2025-09-03", sekarang: witaKeInstant("2025-09-10", "12:00", "00"),
    });
    expect(belum).toHaveLength(0);
  });
});

describe("Tahap 3: siklus penuh jurnal, duplikat, kunci, berhalangan, privasi, piket, pengganti & integrasi Supervisi", () => {
  it("isi jurnal cepat, cegah duplikat, penanda terlambat, kunci + buka kunci tercatat (append-only), dan isolasi antar guru", async () => {
    const sem = await db.semester.findFirstOrThrow({ where: { aktif: true } });
    const siti = await konteks("siti");
    const eko = await konteks("eko");
    const waka = await konteks("waka");
    const admin = await konteks("admin");

    // Slot Siti pada Senin (hari=1) di versi awal (berlaku pada 2025-08-04, Senin)
    const versi = await db.jadwalVersi.findUniqueOrThrow({ where: { semesterId_berlakuMulai: { semesterId: sem.id, berlakuMulai: ymdKeDate("2025-07-14") } } });
    const slotSiti = await db.jadwalSlot.findFirstOrThrow({ where: { versiId: versi.id, hari: 1, guruId: siti.id }, include: { rombel: true } });
    const kewSiti = await db.kewajiban.findFirstOrThrow({ where: { pengampu: { guruId: siti.id } } });
    const kewEko = await db.kewajiban.findFirstOrThrow({ where: { pengampu: { guruId: eko.id } } });

    // Tautan Perangkat Ajar milik guru lain ditolak
    const gagalTautan = await simpanAtauKirimJurnal(siti, {
      tanggal: "2025-08-04", jadwalSlotId: slotSiti.id, terlaksana: true,
      materi: "Aljabar", ringkasan: "Latihan", hadir: 30, kewajibanId: kewEko.id,
    }, true, witaKeInstant("2025-08-04", "10:00", "00"));
    expect(gagalTautan.ok).toBe(false);

    // Kirim jurnal sah pada hari H -> tidak terlambat
    const ok = await simpanAtauKirimJurnal(siti, {
      tanggal: "2025-08-04", jadwalSlotId: slotSiti.id, terlaksana: true,
      materi: "Persamaan Linear", ringkasan: "Diskusi dan latihan soal", hadir: 32, sakit: 1, izin: 0, alfa: 1, kewajibanId: kewSiti.id,
    }, true, witaKeInstant("2025-08-04", "10:00", "00"));
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.terlambat).toBe(false);

    // Guru lain mencoba PATCH draf pada slot milik Siti -> ditolak 403
    await sebagai("eko");
    const resHack = await patchJurnalDraf(new Request("http://x/api", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tanggal: "2025-08-04", jadwalSlotId: slotSiti.id, terlaksana: true, materi: "hack" }),
    }));
    expect(resHack.status).toBe(403);

    // Isolasi baca: Siti, Kajur jurusan rombel, Waka, Kepsek boleh; Eko & Admin DITOLAK
    const infoBaca = { guruPengisiId: siti.id, guruTerjadwalId: siti.id, jurusanId: slotSiti.rombel.jurusanId };
    expect(bolehLihatJurnal(siti, infoBaca)).toBe(true);
    expect(bolehLihatJurnal(waka, infoBaca)).toBe(true);
    expect(bolehLihatJurnal(await konteks("kepsek"), infoBaca)).toBe(true);
    expect(bolehLihatJurnal(eko, infoBaca)).toBe(false);
    expect(bolehLihatJurnal(admin, infoBaca)).toBe(false);

    // Lewat jendela edit (3 jam sesudah kirim) -> terkunci, guru tidak bisa edit lagi
    const jDb = await db.jurnal.findUniqueOrThrow({ where: { id: ok.id } });
    expect(jurnalTerkunci(jDb, 120, witaKeInstant("2025-08-04", "14:00", "00"))).toBe(true);
    const ditolakKunci = await simpanAtauKirimJurnal(siti, {
      tanggal: "2025-08-04", jadwalSlotId: slotSiti.id, terlaksana: true, materi: "Edit terlambat", ringkasan: "x",
    }, true, witaKeInstant("2025-08-04", "14:00", "00"));
    expect(ditolakKunci.ok).toBe(false);

    // Waka buka kunci tanpa alasan ditolak; dengan alasan berhasil & tercatat di jurnal_log append-only
    expect((await bukaKunciJurnal(waka, ok.id, "  ")).ok).toBe(false);
    expect((await bukaKunciJurnal(waka, ok.id, "Koreksi jumlah siswa sakit")).ok).toBe(true);
    const logBuka = await db.jurnalLog.findFirstOrThrow({ where: { entitas: "JURNAL", entitasId: String(ok.id), aksi: "JURNAL_BUKA_KUNCI" } });
    expect(logBuka.alasan).toBe("Koreksi jumlah siswa sakit");
    await expect(db.$executeRaw`UPDATE jurnal_log SET alasan = 'ubah'`).rejects.toThrow(/append-only/);
    await expect(db.$executeRaw`DELETE FROM jurnal_log`).rejects.toThrow(/append-only/);

    // Duplikat jurnal pada (tanggal, jadwalSlotId) dicegah di database
    await expect(db.jurnal.create({
      data: { tanggal: ymdKeDate("2025-08-04"), jadwalSlotId: slotSiti.id, guruTerjadwalId: siti.id, guruPengisiId: siti.id },
    })).rejects.toThrow();

    // Pengisian lewat +2 hari efektif ditandai Terlambat (bukan ditolak)
    const slot2 = await db.jadwalSlot.findFirstOrThrow({ where: { versiId: versi.id, hari: 1, guruId: eko.id } });
    const telat = await simpanAtauKirimJurnal(eko, {
      tanggal: "2025-08-04", jadwalSlotId: slot2.id, terlaksana: true, materi: "VoIP", ringkasan: "Lab", hadir: 28,
    }, true, witaKeInstant("2025-08-12", "09:00", "00"));
    expect(telat.ok).toBe(true);
    if (telat.ok) expect(telat.terlambat).toBe(true);
  });

  it("berhalangan + privasi alasan/lampiran + cari guru kosong + tolak/konfirmasi pengganti + jurnal pengganti + rekap + Piket + integrasi Supervisi", async () => {
    const sem = await db.semester.findFirstOrThrow({ where: { aktif: true } });
    const eko = await konteks("eko");
    const dewi = await konteks("dewi");
    const joko = await konteks("joko");
    const waka = await konteks("waka");
    const kepsek = await konteks("kepsek");
    const kajurTkj = await konteks("kajur.tkj");
    const admin = await konteks("admin");

    // 2025-08-11 = Senin (hari=1): Eko punya jam ke-2 (09:15-10:45) di XI TKJ 1
    // Dewi & Joko tidak mengajar pada Senin jam ke-2 -> kandidat guru kosong!
    await sebagai("eko");
    const fd = new FormData();
    fd.append("tanggalMulai", "2025-08-11");
    fd.append("tanggalSelesai", "2025-08-11");
    fd.append("kategori", "SAKIT");
    fd.append("uraian", "Demam tinggi, rawat jalan (RAHASIA MEDIS)");
    fd.append("tugasSiswa", "Kerjakan latihan subnetting halaman 15");
    fd.append("lampiran", new File([new Uint8Array(PDF)], "surat-dokter.pdf"));

    const resLapor = await postBerhalangan(new Request("http://x/api/berhalangan", { method: "POST", body: fd }));
    expect(resLapor.status).toBe(200);
    const bodyLapor = await resLapor.json();
    const berhalanganId = bodyLapor.id as number;

    // PRIVASI KETAT: Kajur & Piket TIDAK melihat uraian & tidak bisa unduh lampiran (404); Pemilik, Waka, Kepsek boleh!
    const lihatKajur = await ambilBerhalanganTanggal(kajurTkj, "2025-08-11");
    expect(lihatKajur[0].kategori).toBe("SAKIT");
    expect(lihatKajur[0].tugasSiswa).toContain("subnetting");
    expect(lihatKajur[0].uraian).toBeNull();
    expect(lihatKajur[0].adaLampiran).toBe(false);

    const lihatWaka = await ambilBerhalanganTanggal(waka, "2025-08-11");
    expect(lihatWaka[0].uraian).toContain("RAHASIA MEDIS");
    expect(lihatWaka[0].adaLampiran).toBe(true);

    for (const [u, kode] of [["eko", 200], ["waka", 200], ["kepsek", 200], ["kajur.tkj", 404], ["dewi", 404], ["admin", 404]] as const) {
      await sebagai(u);
      const r = await getLampiran(new Request("http://x"), { params: Promise.resolve({ id: String(berhalanganId) }) });
      expect(r.status, `unduh lampiran oleh ${u}`).toBe(kode);
    }

    // Admin tidak melihat daftar berhalangan sama sekali
    expect(await ambilBerhalanganTanggal(admin, "2025-08-11")).toHaveLength(0);

    // Cari guru kosong untuk jam Eko (Senin jam 2): Siti sedang mengajar jam 2 -> tidak muncul; Dewi & Joko muncul!
    const jamEko = lihatWaka[0];
    const kandidat = await cariGuruKosong("2025-08-11", jamEko.slotId);
    const kandidatIds = kandidat.map((k) => k.guruId);
    expect(kandidatIds).not.toContain(eko.id);
    expect(kandidatIds).not.toContain((await konteks("siti")).id); // Siti mengajar Senin jam 2
    expect(kandidatIds).toContain(dewi.id);
    expect(kandidatIds).toContain(joko.id);

    // Waka tetapkan Joko -> Joko tolak tanpa alasan gagal, tolak dengan alasan kembali ke MENUNGGU_PENGGANTI
    const t1 = await tetapkanPengganti(waka, jamEko.jamId, joko.id);
    expect(t1.ok).toBe(true);
    expect((await responsPengganti(joko, t1.ok ? t1.id! : 0, false, "  ")).ok).toBe(false);
    expect((await responsPengganti(joko, t1.ok ? t1.id! : 0, false, "Sedang mendampingi lomba")).ok).toBe(true);
    expect((await db.berhalanganJam.findUniqueOrThrow({ where: { id: jamEko.jamId } })).status).toBe("MENUNGGU_PENGGANTI");

    // Tetapkan Dewi -> Dewi konfirmasi -> Dewi isi jurnal sebagai pengganti -> status jam TERLAKSANA
    const t2 = await tetapkanPengganti(waka, jamEko.jamId, dewi.id);
    expect(t2.ok).toBe(true);
    expect((await responsPengganti(dewi, t2.ok ? t2.id! : 0, true)).ok).toBe(true);
    expect((await db.berhalanganJam.findUniqueOrThrow({ where: { id: jamEko.jamId } })).status).toBe("PENGGANTI_KONFIRMASI");

    const jPengganti = await simpanAtauKirimJurnal(dewi, {
      tanggal: "2025-08-11", jadwalSlotId: jamEko.slotId, terlaksana: true,
      materi: "Latihan subnetting (titipan Pak Eko)", ringkasan: "Siswa mengerjakan tugas kelompok", hadir: 31,
    }, true, witaKeInstant("2025-08-11", "11:00", "00"));
    expect(jPengganti.ok).toBe(true);
    expect((await db.berhalanganJam.findUniqueOrThrow({ where: { id: jamEko.jamId } })).status).toBe("TERLAKSANA");

    // Rekap mencatat 1 jam pengganti untuk Dewi dan 1 jam berhalangan (SAKIT) untuk Eko
    const rekap = await hitungRekapJurnal({ semesterId: sem.id, mulai: "2025-08-11", selesai: "2025-08-11", sekarang: witaKeInstant("2025-08-12", "12:00", "00") });
    expect(rekap.totalJamPengganti).toBe(1);
    expect(rekap.trenKetidakhadiran.SAKIT).toBe(1);
    expect(rekap.perGuru.find((g) => g.guruId === dewi.id)?.jamPengganti).toBe(1);

    // GURU PIKET: di luar hari tugas otomatis tidak punya izin!
    const hariIni = tanggalWita();
    const besok = geserHari(hariIni, 1);
    expect((await tetapkanPiket(waka, besok, joko.id)).ok).toBe(true);
    expect(await isPiketPadaTanggal(joko.id, besok)).toBe(true);
    expect(await isPiketPadaTanggal(joko.id, hariIni)).toBe(false);
    // Joko (bukan piket hari ini) mencoba mencatat mendadak atas nama Eko -> DITOLAK!
    const ditolakPiket = await laporBerhalangan(joko, {
      guruId: eko.id, tanggalMulai: hariIni, tanggalSelesai: hariIni, kategori: "IZIN",
    });
    expect(ditolakPiket.ok).toBe(false);

    // INTEGRASI TAHAP 2 (Supervisi): menjadwalkan supervisi pada tanggal Eko berhalangan memberi peringatan lembut (tidak memblokir!)
    const jenisObs = await db.supervisiJenis.findUniqueOrThrow({ where: { kode: "PELAKSANAAN" } });
    const instObs = await db.supervisiInstrumen.findFirstOrThrow({ where: { status: "TERBIT", seri: { jenisId: jenisObs.id, peranSasaran: "GURU" } } });
    const pengampuEko = await db.pengampu.findFirstOrThrow({ where: { guruId: eko.id, semesterId: sem.id } });
    const sup = await buatJadwalSupervisi(kajurTkj, {
      semesterId: sem.id, jenisId: jenisObs.id, instrumenId: instObs.id,
      subjekId: eko.id, peranSubjek: "GURU", penilaiId: kajurTkj.id, pengampuId: pengampuEko.id,
      mulai: witaKeInstant("2025-08-11", "07:30", "00"), selesai: witaKeInstant("2025-08-11", "08:30", "00"),
    });
    expect(sup.ok).toBe(true);
    if (sup.ok) {
      expect(sup.peringatan?.some((p) => p.includes("berhalangan"))).toBe(true);
      expect(sup.peringatan?.some((p) => p.includes("tidak terjadwal"))).toBe(true);
    }
  });
});
