import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

if (!process.env.DATABASE_URL?.includes("simkur_test")) {
  throw new Error("Tes supervisi hanya boleh dijalankan pada database simkur_test. Gunakan: npm test");
}
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "simkur-sup-"));

let pelaku: Awaited<ReturnType<typeof konteks>> | null = null;
vi.mock("@/server/session", () => ({ getPengguna: async () => pelaku }));

import { db } from "@/server/db";
import { bolehBeriCatatanWaka, bolehBukaKunci, bolehLihatSupervisi } from "@/modules/supervisi/akses";
import { gandakanInstrumen, simpanStrukturInstrumen, terbitkanInstrumen } from "@/modules/supervisi/instrumen";
import { buatJadwalSupervisi } from "@/modules/supervisi/jadwal";
import { bukaKunciPenilaian, kunciPenilaian, simpanDrafPenilaian, tambahCatatanWaka } from "@/modules/supervisi/penilaian";
import { buatRtl, ubahProgresRtl, verifikasiRtl } from "@/modules/supervisi/rtl";
import { PATCH as patchDraf } from "@/app/api/supervisi/[id]/draf/route";
import { POST as unggahBerkas } from "@/app/api/kewajiban/[id]/versi/route";
import { GET as unduhBerkas } from "@/app/api/berkas/[versiId]/route";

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
beforeAll(async () => { pelaku = null; });

describe("Modul Supervisi: instrumen berversi & keabadian", () => {
  it("instrumen terbit tidak dapat diubah di DB, gandakan membuat versi baru DRAF", async () => {
    const inst = await db.supervisiInstrumen.findFirstOrThrow({ where: { status: "TERBIT" }, include: { aspek: true } });
    // Trigger DB menolak perubahan aspek pada instrumen TERBIT
    await expect(db.supervisiAspek.update({ where: { id: inst.aspek[0].id }, data: { nama: "Diubah paksa" } })).rejects.toThrow(/tidak dapat diubah/);

    const waka = await sebagai("waka");
    const g = await gandakanInstrumen(waka, inst.id);
    expect(g.ok).toBe(true);
    if (!g.ok || !g.id) return;
    const baru = await db.supervisiInstrumen.findUniqueOrThrow({ where: { id: g.id } });
    expect(baru.versi).toBe(inst.versi + 1);
    expect(baru.status).toBe("DRAF");

    // Versi DRAF dapat diubah lalu diterbitkan
    expect((await simpanStrukturInstrumen(waka, baru.id, [
      { nama: "Aspek Baru", indikator: [{ uraian: "Indikator 1", deskriptor: [1, 2, 3, 4].map((s) => ({ skor: s, uraian: `D${s}` })) }] },
    ])).ok).toBe(true);
    expect((await terbitkanInstrumen(waka, baru.id)).ok).toBe(true);
  });
});

describe("Modul Supervisi: siklus penuh, kerahasiaan, bentrok, dan audit", () => {
  let supId: number;
  let semesterId: number;

  it("menolak penilai menilai diri sendiri (server & DB CHECK)", async () => {
    const sem = await db.semester.findFirstOrThrow({ where: { aktif: true } });
    semesterId = sem.id;
    const jenis = await db.supervisiJenis.findUniqueOrThrow({ where: { kode: "ADMINISTRASI" } });
    const inst = await db.supervisiInstrumen.findFirstOrThrow({ where: { status: "TERBIT", seri: { jenisId: jenis.id, peranSasaran: "GURU" } } });
    const kajurTkj = await sebagai("kajur.tkj");

    const r = await buatJadwalSupervisi(kajurTkj, {
      semesterId, jenisId: jenis.id, instrumenId: inst.id,
      subjekId: kajurTkj.id, peranSubjek: "GURU", penilaiId: kajurTkj.id,
      mulai: new Date("2026-09-01T01:00:00Z"), selesai: new Date("2026-09-01T02:00:00Z"),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.galat).toContain("dirinya sendiri");

    // DB CHECK juga menolak bila ditembak langsung
    await expect(db.supervisi.create({
      data: {
        semesterId, jenisId: jenis.id, instrumenId: inst.id,
        subjekId: kajurTkj.id, peranSubjek: "GURU", penilaiId: kajurTkj.id,
        mulai: new Date("2026-09-01T01:00:00Z"), selesai: new Date("2026-09-01T02:00:00Z"),
        dijadwalkanOleh: kajurTkj.id,
      },
    })).rejects.toThrow(/supervisi_bukan_diri_sendiri/);
  });

  it("Kajur menjadwalkan guru jurusannya, mendeteksi bentrok waktu, dan menolak jurusan lain", async () => {
    const jenis = await db.supervisiJenis.findUniqueOrThrow({ where: { kode: "PELAKSANAAN" } });
    const inst = await db.supervisiInstrumen.findFirstOrThrow({ where: { status: "TERBIT", seri: { jenisId: jenis.id, peranSasaran: "GURU" } } });
    const kajurTkj = await sebagai("kajur.tkj");
    const eko = await konteks("eko"); // guru TKJ
    const joko = await konteks("joko"); // guru TBSM
    const pengampuEko = await db.pengampu.findFirstOrThrow({ where: { guruId: eko.id, semesterId } });
    const pengampuJoko = await db.pengampu.findFirstOrThrow({ where: { guruId: joko.id, semesterId } });

    // Kajur TKJ tidak boleh menjadwalkan guru TBSM
    const lintas = await buatJadwalSupervisi(kajurTkj, {
      semesterId, jenisId: jenis.id, instrumenId: inst.id,
      subjekId: joko.id, peranSubjek: "GURU", penilaiId: kajurTkj.id, pengampuId: pengampuJoko.id,
      mulai: new Date("2026-09-02T01:00:00Z"), selesai: new Date("2026-09-02T02:30:00Z"),
    });
    expect(lintas.ok).toBe(false);

    // Jadwal sah untuk Eko (TKJ)
    const ok = await buatJadwalSupervisi(kajurTkj, {
      semesterId, jenisId: jenis.id, instrumenId: inst.id,
      subjekId: eko.id, peranSubjek: "GURU", penilaiId: kajurTkj.id, pengampuId: pengampuEko.id,
      mulai: new Date("2026-09-02T01:00:00Z"), selesai: new Date("2026-09-02T02:30:00Z"),
    });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    supId = ok.id;

    // Jadwal bentrok untuk penilai yang sama pada jam tumpang tindih ditolak
    const siti = await konteks("siti");
    const pengampuSitiTkj = await db.pengampu.findFirstOrThrow({ where: { guruId: siti.id, semesterId, rombel: { jurusan: { kode: "TKJ" } } } });
    const bentrok = await buatJadwalSupervisi(kajurTkj, {
      semesterId, jenisId: jenis.id, instrumenId: inst.id,
      subjekId: siti.id, peranSubjek: "GURU", penilaiId: kajurTkj.id, pengampuId: pengampuSitiTkj.id,
      mulai: new Date("2026-09-02T02:00:00Z"), selesai: new Date("2026-09-02T03:00:00Z"),
    });
    expect(bentrok.ok).toBe(false);
    if (!bentrok.ok) expect(bentrok.galat).toContain("bentrok");
  });

  it("siklus nilai -> kunci -> kerahasiaan ketat -> catatan Waka -> buka kunci tercatat -> RTL -> verifikasi", async () => {
    const kajurTkj = await sebagai("kajur.tkj");
    const s = await db.supervisi.findUniqueOrThrow({
      where: { id: supId },
      include: { instrumen: { include: { aspek: { include: { indikator: true } } } } },
    });
    const indIds = s.instrumen.aspek.flatMap((a) => a.indikator.map((i) => i.id));

    // Isi sebagian draf -> status jadi DRAF
    expect((await simpanDrafPenilaian(kajurTkj, supId, {
      skor: [{ indikatorId: indIds[0], skor: 4, catatan: "Apersepsi kuat" }],
      kesimpulan: "Pembelajaran berjalan baik.",
      kekuatan: "Siswa aktif praktik",
      areaPerbaikan: "Perkuat asesmen formatif",
    })).ok).toBe(true);

    // Selama DRAF: subjek (Eko), guru lain (Siti), Kajur lain (TBSM), Admin TIDAK boleh melihat/mengedit lewat API
    const drafObj = await db.supervisi.findUniqueOrThrow({ where: { id: supId } });
    expect(bolehLihatSupervisi(await konteks("eko"), drafObj)).toBe(false);
    expect(bolehLihatSupervisi(await konteks("siti"), drafObj)).toBe(false);
    expect(bolehLihatSupervisi(await konteks("kajur.tbsm"), drafObj)).toBe(false);
    expect(bolehLihatSupervisi(await konteks("admin"), drafObj)).toBe(false);

    // Guru lain mencoba PATCH draf lewat endpoint API -> ditolak 403
    await sebagai("siti");
    const resIlegal = await patchDraf(
      new Request("http://x/api", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kesimpulan: "hack" }) }),
      { params: Promise.resolve({ id: String(supId) }) },
    );
    expect(resIlegal.status).toBe(403);

    // Kunci sebelum semua indikator terisi ditolak
    await sebagai("kajur.tkj");
    expect((await kunciPenilaian(kajurTkj, supId)).ok).toBe(false);

    // Skor 1 tanpa catatan ditolak saat kunci
    expect((await simpanDrafPenilaian(kajurTkj, supId, {
      skor: indIds.map((id, i) => ({ indikatorId: id, skor: i === 0 ? 1 : 3, catatan: "" })),
    })).ok).toBe(true);
    const gagalSkor1 = await kunciPenilaian(kajurTkj, supId);
    expect(gagalSkor1.ok).toBe(false);

    // Isi lengkap dengan skor 3-4 lalu Kunci & Kirim
    expect((await simpanDrafPenilaian(kajurTkj, supId, {
      skor: indIds.map((id, i) => ({ indikatorId: id, skor: i % 2 === 0 ? 4 : 3, catatan: "Tercatat" })),
    })).ok).toBe(true);
    expect((await kunciPenilaian(kajurTkj, supId)).ok).toBe(true);

    const terkunci = await db.supervisi.findUniqueOrThrow({ where: { id: supId }, include: { hasil: true } });
    expect(terkunci.status).toBe("TERKUNCI");
    expect(Number(terkunci.hasil?.skorAkhir)).toBeGreaterThan(3);
    expect(terkunci.hasil?.kategori).toBeTruthy();

    // Setelah TERKUNCI: Eko (subjek), Kajur TKJ, Waka, Kepsek boleh lihat; Siti (guru lain), Kajur TBSM, Admin DITOLAK
    expect(bolehLihatSupervisi(await konteks("eko"), terkunci)).toBe(true);
    expect(bolehLihatSupervisi(await konteks("kajur.tkj"), terkunci)).toBe(true);
    expect(bolehLihatSupervisi(await konteks("waka"), terkunci)).toBe(true);
    expect(bolehLihatSupervisi(await konteks("kepsek"), terkunci)).toBe(true);
    expect(bolehLihatSupervisi(await konteks("siti"), terkunci)).toBe(false);
    expect(bolehLihatSupervisi(await konteks("kajur.tbsm"), terkunci)).toBe(false);
    expect(bolehLihatSupervisi(await konteks("admin"), terkunci)).toBe(false);

    // Nilai terkunci tidak dapat diubah di DB (trigger) maupun lewat service
    await expect(db.supervisiSkor.updateMany({ where: { supervisiId: supId }, data: { skor: 1 } })).rejects.toThrow(/dikunci/);
    expect((await simpanDrafPenilaian(kajurTkj, supId, { kesimpulan: "ubah" })).ok).toBe(false);

    // Waka hanya memberi catatan (tidak ubah nilai)
    const waka = await sebagai("waka");
    expect((await tambahCatatanWaka(waka, supId, "Pertahankan praktik kolaboratif di bengkel.")).ok).toBe(true);
    expect(await db.supervisiCatatanWaka.count({ where: { supervisiId: supId } })).toBe(1);

    // Pembukaan kunci tanpa alasan ditolak; dengan alasan berhasil & tercatat di log
    expect((await bukaKunciPenilaian(waka, supId, "   ")).ok).toBe(false);
    expect((await bukaKunciPenilaian(waka, supId, "Salah input skor indikator 2.2 oleh penilai.")).ok).toBe(true);
    expect((await db.supervisi.findUniqueOrThrow({ where: { id: supId } })).jumlahBukaKunci).toBe(1);
    const logBuka = await db.supervisiLog.findFirstOrThrow({ where: { supervisiId: supId, aksi: "KUNCI_DIBUKA" } });
    expect(logBuka.alasan).toBe("Salah input skor indikator 2.2 oleh penilai.");

    // Kunci kembali oleh penilai lalu lanjut RTL
    expect((await kunciPenilaian(kajurTkj, supId)).ok).toBe(true);
    const rtlRes = await buatRtl(kajurTkj, supId, "Menyusun lembar asesmen formatif praktik", "2026-10-01");
    expect(rtlRes.ok).toBe(true);
    const rtlId = rtlRes.ok ? rtlRes.id! : 0;

    // Guru lain tidak boleh mengubah progres RTL milik Eko
    expect((await ubahProgresRtl(await konteks("siti"), rtlId, "BERJALAN")).ok).toBe(false);
    // Eko (subjek) memperbarui progres + refleksi lalu lapor selesai
    const eko = await konteks("eko");
    expect((await ubahProgresRtl(eko, rtlId, "BERJALAN", "Sedang menyusun rubrik formatif.")).ok).toBe(true);
    expect((await ubahProgresRtl(eko, rtlId, "SELESAI", "Rubrik sudah diterapkan di kelas XI TKJ 1.")).ok).toBe(true);
    // Penilai memverifikasi selesai
    expect((await verifikasiRtl(kajurTkj, rtlId, true, "Sudah sesuai target.")).ok).toBe(true);
    expect((await db.supervisiRtl.findUniqueOrThrow({ where: { id: rtlId } })).status).toBe("TERVERIFIKASI");

    // Log audit & catatan Waka bersifat append-only
    await expect(db.$executeRaw`UPDATE supervisi_log SET alasan = 'x'`).rejects.toThrow(/append-only/);
    await expect(db.$executeRaw`DELETE FROM supervisi_log`).rejects.toThrow(/append-only/);
    await expect(db.$executeRaw`DELETE FROM supervisi_catatan_waka`).rejects.toThrow(/append-only/);
  });

  it("Kepsek menilai Waka: Waka tidak boleh buka kunci atau beri catatan pada supervisinya sendiri", async () => {
    const jenis = await db.supervisiJenis.findUniqueOrThrow({ where: { kode: "MANAJERIAL" } });
    const inst = await db.supervisiInstrumen.findFirstOrThrow({ where: { status: "TERBIT", seri: { jenisId: jenis.id, peranSasaran: "WAKA_KURIKULUM" } } });
    const kepsek = await konteks("kepsek");
    const waka = await konteks("waka");

    const j = await buatJadwalSupervisi(kepsek, {
      semesterId, jenisId: jenis.id, instrumenId: inst.id,
      subjekId: waka.id, peranSubjek: "WAKA_KURIKULUM", penilaiId: kepsek.id,
      mulai: new Date("2026-09-05T01:00:00Z"), selesai: new Date("2026-09-05T02:00:00Z"),
    });
    expect(j.ok).toBe(true);
    if (!j.ok) return;

    const s = await db.supervisi.findUniqueOrThrow({
      where: { id: j.id },
      include: { instrumen: { include: { aspek: { include: { indikator: true } } } } },
    });
    const indIds = s.instrumen.aspek.flatMap((a) => a.indikator.map((i) => i.id));
    expect((await simpanDrafPenilaian(kepsek, j.id, { skor: indIds.map((id) => ({ indikatorId: id, skor: 4 })) })).ok).toBe(true);
    expect((await kunciPenilaian(kepsek, j.id)).ok).toBe(true);

    const terkunci = await db.supervisi.findUniqueOrThrow({ where: { id: j.id } });
    expect(bolehBeriCatatanWaka(waka, terkunci)).toBe(false);
    expect(bolehBukaKunci(waka, terkunci)).toBe(false);
    expect(bolehBukaKunci(kepsek, terkunci)).toBe(true);
  });

  it("integrasi Perangkat Ajar: penilai supervisi Administrasi (lintas jurusan untuk Kajur-sebagai-guru) boleh mengunduh berkas subjek", async () => {
    // Kajur TKJ mengunggah ATP-nya sendiri
    const kajurTkj = await sebagai("kajur.tkj");
    const kew = await db.kewajiban.findFirstOrThrow({ where: { pengampu: { guruId: kajurTkj.id, semesterId } } });
    const fd = new FormData();
    fd.append("berkas", new File([new Uint8Array(PDF)], "atp-kajur-tkj.pdf"));
    expect((await unggahBerkas(new Request("http://x/api", { method: "POST", body: fd }), { params: Promise.resolve({ id: String(kew.id) }) })).status).toBe(200);
    const versi = await db.versiDokumen.findFirstOrThrow({ where: { kewajibanId: kew.id } });

    // Sebelum ditugaskan, Kajur TBSM tidak boleh mengunduh berkas guru TKJ (404)
    await sebagai("kajur.tbsm");
    expect((await unduhBerkas(new Request("http://x/api"), { params: Promise.resolve({ versiId: String(versi.id) }) })).status).toBe(404);

    // Waka menjadwalkan Kajur TBSM untuk supervisi Administrasi atas Kajur TKJ (sebagai Guru)
    const waka = await konteks("waka");
    const kajurTbsm = await konteks("kajur.tbsm");
    const jenisAdm = await db.supervisiJenis.findUniqueOrThrow({ where: { kode: "ADMINISTRASI" } });
    const instAdm = await db.supervisiInstrumen.findFirstOrThrow({ where: { status: "TERBIT", seri: { jenisId: jenisAdm.id, peranSasaran: "GURU" } } });
    const j = await buatJadwalSupervisi(waka, {
      semesterId, jenisId: jenisAdm.id, instrumenId: instAdm.id,
      subjekId: kajurTkj.id, peranSubjek: "GURU", penilaiId: kajurTbsm.id,
      mulai: new Date("2026-09-07T01:00:00Z"), selesai: new Date("2026-09-07T02:00:00Z"),
    });
    expect(j.ok).toBe(true);

    // Sekarang Kajur TBSM sebagai penilai Administrasi BOLEH mengunduh berkas referensi tersebut
    await sebagai("kajur.tbsm");
    expect((await unduhBerkas(new Request("http://x/api"), { params: Promise.resolve({ versiId: String(versi.id) }) })).status).toBe(200);

    // Guru lain & Admin tetap DITOLAK (404)
    await sebagai("dewi");
    expect((await unduhBerkas(new Request("http://x/api"), { params: Promise.resolve({ versiId: String(versi.id) }) })).status).toBe(404);
    await sebagai("admin");
    expect((await unduhBerkas(new Request("http://x/api"), { params: Promise.resolve({ versiId: String(versi.id) }) })).status).toBe(404);
  });
});
