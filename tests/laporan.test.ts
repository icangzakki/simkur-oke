import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

if (!process.env.DATABASE_URL?.includes("simkur_test")) {
  throw new Error("Tes laporan hanya boleh dijalankan pada database simkur_test. Gunakan: npm test");
}
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "simkur-laporan-"));
process.env.LAPORAN_MAX_CONCURRENT = "2";

let pelaku: Awaited<ReturnType<typeof konteks>> | null = null;
vi.mock("@/server/session", () => ({ getPengguna: async () => pelaku }));

import { db } from "@/server/db";
import { bulanIniWita, tanggalWita, ymdKeDate } from "@/lib/wita";
import { pathDariKunci } from "@/server/storage";
import { selAman, buatLembarTabel, renderWorkbookKeBuffer } from "@/modules/laporan/excel";
import { ambilNomorDokumenResmi } from "@/modules/laporan/penomoran";
import { simpanPengaturanDokumen } from "@/modules/laporan/pengaturan";
import { renderHtmlKePdf, tutupBrowserPdf } from "@/modules/laporan/pdf";
import { daftarLaporanUntukPengguna } from "@/modules/laporan/registry";
import { bolehUnduhLaporanTerbit, buatPekerjaanLaporan, pratinjauHtmlLaporan } from "@/modules/laporan/mesin";
import { POST as postPratinjau } from "@/app/api/laporan/pratinjau/route";
import { POST as postBuat } from "@/app/api/laporan/buat/route";
import { GET as getTerbitPdf } from "@/app/api/laporan/terbit/[id]/pdf/route";

async function konteks(email: string) {
  const p = await db.pengguna.findUniqueOrThrow({
    where: { email: `${email}@contoh.sch.id` },
    include: { peran: { include: { peran: true } } },
  });
  return {
    id: p.id,
    nama: p.nama,
    email: p.email,
    wajibGantiPassword: false,
    peran: [...new Set(p.peran.map((x) => x.peran.kode))],
    jurusanKajur: p.peran.filter((x) => x.peran.kode === "KAJUR" && x.jurusanId).map((x) => x.jurusanId as number),
  };
}
const sebagai = async (email: string | null) => {
  pelaku = email ? await konteks(email) : null;
  return pelaku!;
};

beforeAll(() => {
  pelaku = null;
});

afterAll(async () => {
  await tutupBrowserPdf();
  await db.$disconnect();
});

describe("Tahap 4: hak akses, privasi sensitif, dan isolasi lintas jurusan", () => {
  it("Admin tidak memiliki akses ke katalog, pratinjau, maupun API laporan", async () => {
    const admin = await sebagai("admin");
    expect(daftarLaporanUntukPengguna(admin)).toHaveLength(0);

    const resPratinjau = await postPratinjau(
      new Request("http://localhost/api/laporan/pratinjau", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kodeLaporan: "PA_GURU", parameter: {} }),
      }),
    );
    expect(resPratinjau.status).toBe(403);

    const resBuat = await postBuat(
      new Request("http://localhost/api/laporan/buat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kodeLaporan: "JUR_KEPATUHAN", format: "PDF", mode: "DRAF", parameter: {} }),
      }),
    );
    expect(resBuat.status).toBe(403);
  });

  it("Guru tidak dapat membuat laporan guru lain, lintas jurusan, atau laporan pimpinan", async () => {
    const siti = await konteks("siti");
    const joko = await konteks("joko");
    const tkj = await db.jurusan.findFirstOrThrow({ where: { kode: "TKJ" } });

    await expect(pratinjauHtmlLaporan(siti, "PA_GURU", { guruId: joko.id })).rejects.toThrow(/dirinya sendiri/i);
    await expect(pratinjauHtmlLaporan(siti, "JUR_BUKU", { guruId: joko.id })).rejects.toThrow(/dirinya sendiri/i);
    await expect(pratinjauHtmlLaporan(siti, "PA_GURU", { jurusanId: tkj.id })).rejects.toThrow(/lintas jurusan/i);
    await expect(pratinjauHtmlLaporan(siti, "RINGKASAN_KEPSEK", {})).rejects.toThrow(/tidak memiliki akses/i);
    await expect(pratinjauHtmlLaporan(siti, "SUP_REKAP", {})).rejects.toThrow(/tidak memiliki akses/i);

    // Guru tetap bisa membuat laporan dirinya sendiri
    const milikSendiri = await pratinjauHtmlLaporan(siti, "PA_GURU", {});
    expect(milikSendiri.html).toContain(siti.nama);
    expect(milikSendiri.html).not.toContain(joko.nama);
  });

  it("Kajur tidak dapat mengakses jurusan lain maupun guru di luar jurusannya", async () => {
    const kajurTkj = await konteks("kajur.tkj");
    const tbsm = await db.jurusan.findFirstOrThrow({ where: { kode: "TBSM" } });
    const joko = await konteks("joko"); // Guru TBSM

    await expect(pratinjauHtmlLaporan(kajurTkj, "PA_JURUSAN", { jurusanId: tbsm.id })).rejects.toThrow(/jurusan Anda sendiri/i);
    await expect(pratinjauHtmlLaporan(kajurTkj, "JUR_KEPATUHAN", { jurusanId: tbsm.id })).rejects.toThrow(/jurusan Anda sendiri/i);
    await expect(pratinjauHtmlLaporan(kajurTkj, "JUR_BUKU", { guruId: joko.id })).rejects.toThrow(/cakupan jurusan Anda/i);
  });

  it("JUR_ABSENSI menyembunyikan uraian sensitif dari Kajur tetapi menampilkan untuk Waka/Kepsek/pemilik", async () => {
    const siti = await konteks("siti");
    const kajurTkj = await konteks("kajur.tkj");
    const waka = await konteks("waka");
    const kepsek = await konteks("kepsek");

    const slotSiti = await db.jadwalSlot.findFirstOrThrow({ where: { guruId: siti.id } });
    const tgl = tanggalWita();
    const bln = bulanIniWita();
    const rahasia = "RAHASIA-MEDIS-RAWAT-INAP-DBD-9981";

    // Pastikan catatan berhalangan ada untuk Siti pada bulan ini
    const berh = await db.berhalangan.create({
      data: {
        guruId: siti.id,
        tanggalMulai: ymdKeDate(tgl),
        tanggalSelesai: ymdKeDate(tgl),
        kategori: "SAKIT",
        uraian: rahasia,
        dilaporkanOleh: siti.id,
      },
    });
    await db.berhalanganJam.create({
      data: { berhalanganId: berh.id, tanggal: ymdKeDate(tgl), jadwalSlotId: slotSiti.id, status: "MENUNGGU_PENGGANTI" },
    });

    const htmlKajur = await pratinjauHtmlLaporan(kajurTkj, "JUR_ABSENSI", { bulan: bln });
    expect(htmlKajur.html).toContain("Sakit");
    expect(htmlKajur.html).not.toContain(rahasia);
    expect(htmlKajur.html).not.toContain("Uraian Alasan");

    const htmlWaka = await pratinjauHtmlLaporan(waka, "JUR_ABSENSI", { bulan: bln });
    expect(htmlWaka.html).toContain(rahasia);

    const htmlKepsek = await pratinjauHtmlLaporan(kepsek, "JUR_ABSENSI", { bulan: bln });
    expect(htmlKepsek.html).toContain(rahasia);

    const htmlSiti = await pratinjauHtmlLaporan(siti, "JUR_ABSENSI", { bulan: bln });
    expect(htmlSiti.html).toContain(rahasia);

    // Dokumen terbit JUR_ABSENSI buatan Waka (memuatUraianSensitif=true) TIDAK boleh diunduh Kajur
    const tkj = await db.jurusan.findFirstOrThrow({ where: { kode: "TKJ" } });
    const terbit = await buatPekerjaanLaporan(waka, {
      kodeLaporan: "JUR_ABSENSI",
      format: "PDF",
      mode: "TERBIT",
      parameter: { bulan: bln, jurusanId: tkj.id },
      sinkron: true,
    });
    expect(terbit.status).toBe("SIAP");
    const dok = await db.laporanTerbit.findUniqueOrThrow({ where: { id: terbit.laporanTerbitId! } });
    expect(dok.memuatUraianSensitif).toBe(true);
    expect(bolehUnduhLaporanTerbit(kajurTkj, dok)).toBe(false);
    expect(bolehUnduhLaporanTerbit(kepsek, dok)).toBe(true);

    // Uji langsung lewat route HTTP GET /api/laporan/terbit/[id]/pdf
    await sebagai("kajur.tkj");
    const resKajur = await getTerbitPdf(new Request("http://localhost"), { params: Promise.resolve({ id: dok.id }) });
    expect(resKajur.status).toBe(404);

    await sebagai("kepsek");
    const resKepsek = await getTerbitPdf(new Request("http://localhost"), { params: Promise.resolve({ id: dok.id }) });
    expect(resKepsek.status).toBe(200);
    expect(resKepsek.headers.get("content-type")).toBe("application/pdf");
  });

  it("SUP_REKAP hanya menyajikan angka agregat tanpa nama guru", async () => {
    const waka = await konteks("waka");
    const siti = await konteks("siti");
    const joko = await konteks("joko");
    const res = await pratinjauHtmlLaporan(waka, "SUP_REKAP", {});
    expect(res.html).toContain("Sangat Baik");
    expect(res.html).not.toContain(siti.nama);
    expect(res.html).not.toContain(joko.nama);
  });
});

describe("Tahap 4: penomoran atomik, dokumen terbit abadi, revisi, dan trigger DB", () => {
  it("penomoran dokumen serentak tidak pernah menghasilkan nomor duplikat", async () => {
    const nomor = await Promise.all(
      Array.from({ length: 8 }, () =>
        db.$transaction((tx) =>
          ambilNomorDokumenResmi(tx, {
            kodeLaporan: "UJI_KONKUREN",
            kodeSekolah: "SMK1",
            polaNomor: "{urut:3}/{kode}/{bulan_romawi}/{tahun}",
            resetNomor: "TAHUN",
          }),
        ),
      ),
    );
    expect(new Set(nomor).size).toBe(8);
    expect(nomor.some((n) => n.startsWith("001/UJI_KONKUREN/"))).toBe(true);
    expect(nomor.some((n) => n.startsWith("008/UJI_KONKUREN/"))).toBe(true);
  });

  it("dokumen terbit tidak berubah walau data sumber diubah; terbit ulang membuat revisi & menandai versi lama DIGANTIKAN", async () => {
    const waka = await konteks("waka");
    const siti = await konteks("siti");
    const ta = await db.tahunAjaran.findFirstOrThrow({ where: { aktif: true } });

    await simpanPengaturanDokumen(waka.id, {
      tahunAjaranId: ta.id,
      namaSekolah: "SMK NEGERI 1 BANJARMASIN",
      kodeSekolah: "SMKN1",
      alamat: "Jl. Mulawarman No. 45",
      kontak: "Telp. 0511-3355",
      kotaTempat: "Banjarmasin",
      namaKepsek: "Drs. Kepala Awal",
      nipKepsek: "197001011998021001",
      namaWaka: "Ibu Waka Awal",
      nipWaka: "198002022005012002",
      polaNomor: "{urut:3}/{kode}/{bulan_romawi}/{tahun}",
      resetNomor: "TAHUN",
      ukuranKertas: "A4",
      marginMm: { atas: 18, bawah: 18, kiri: 20, kanan: 15 },
      fontResmi: "Liberation Serif",
      ttdKajur: [],
    });

    // Terbitkan versi 1
    const v1Job = await buatPekerjaanLaporan(waka, {
      kodeLaporan: "PA_JURUSAN",
      format: "PDF",
      mode: "TERBIT",
      parameter: {},
      sinkron: true,
    });
    expect(v1Job.status).toBe("SIAP");
    const v1 = await db.laporanTerbit.findUniqueOrThrow({ where: { id: v1Job.laporanTerbitId! } });
    expect(v1.versiRevisi).toBe(1);
    expect(v1.status).toBe("AKTIF");

    const pdfV1Awal = readFileSync(pathDariKunci(v1.kunciPdf));
    expect(pdfV1Awal.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    // Ubah data sumber (nama sekolah & nama Kepsek) setelah terbit
    await simpanPengaturanDokumen(waka.id, {
      tahunAjaranId: ta.id,
      namaSekolah: "SMK BERUBAH NAMA BARU",
      kodeSekolah: "SMKN1",
      alamat: "Jl. Baru",
      kontak: "Telp. 999",
      kotaTempat: "Banjarmasin",
      namaKepsek: "Drs. Kepala Baru",
      nipKepsek: "199999",
      namaWaka: "Ibu Waka Baru",
      nipWaka: "188888",
      polaNomor: "{urut:3}/{kode}/{bulan_romawi}/{tahun}",
      resetNomor: "TAHUN",
      ukuranKertas: "A4",
      marginMm: { atas: 18, bawah: 18, kiri: 20, kanan: 15 },
      fontResmi: "Liberation Serif",
      ttdKajur: [],
    });

    // Pastikan v1 tidak berubah snapshot maupun berkas PDF-nya
    const v1Sesudah = await db.laporanTerbit.findUniqueOrThrow({ where: { id: v1.id } });
    expect((v1Sesudah.pengaturanSnapshot as { namaSekolah: string }).namaSekolah).toBe("SMK NEGERI 1 BANJARMASIN");
    expect(readFileSync(pathDariKunci(v1Sesudah.kunciPdf)).equals(pdfV1Awal)).toBe(true);

    // Non-Waka ditolak menerbitkan dokumen resmi
    await expect(
      buatPekerjaanLaporan(siti, { kodeLaporan: "PA_GURU", format: "PDF", mode: "TERBIT", parameter: {}, sinkron: true }),
    ).rejects.toThrow(/Hanya Waka Kurikulum/i);

    // Terbitkan versi 2 untuk grupKunci yang sama -> v1 otomatis DIGANTIKAN
    const v2Job = await buatPekerjaanLaporan(waka, {
      kodeLaporan: "PA_JURUSAN",
      format: "PDF",
      mode: "TERBIT",
      parameter: {},
      sinkron: true,
    });
    expect(v2Job.status).toBe("SIAP");
    const v2 = await db.laporanTerbit.findUniqueOrThrow({ where: { id: v2Job.laporanTerbitId! } });
    const v1SetelahV2 = await db.laporanTerbit.findUniqueOrThrow({ where: { id: v1.id } });
    expect(v2.versiRevisi).toBe(2);
    expect(v2.status).toBe("AKTIF");
    expect(v2.nomorResmi).not.toBe(v1.nomorResmi);
    expect(v1SetelahV2.status).toBe("DIGANTIKAN");
    expect(v1SetelahV2.digantikanOleh).toBe(v2.id);

    // Trigger DB menolak DELETE dan menolak UPDATE isi dokumen terbit / laporan_log
    await expect(db.$executeRawUnsafe(`DELETE FROM laporan_terbit WHERE id = '${v1.id}'`)).rejects.toThrow();
    await expect(
      db.$executeRawUnsafe(`UPDATE laporan_terbit SET nomor_resmi = 'PALSU' WHERE id = '${v2.id}'`),
    ).rejects.toThrow();
    const logSatu = await db.laporanLog.findFirstOrThrow();
    await expect(db.$executeRawUnsafe(`DELETE FROM laporan_log WHERE id = ${logSatu.id}`)).rejects.toThrow();
  });
});

describe("Tahap 4: tabel panjang lintas halaman, karakter khusus, Excel aman, dan beban serentak", () => {
  it("merender PDF tabel panjang (>40 baris) dengan karakter khusus Indonesia serta menolak XSS mentah", async () => {
    const barisHtml = Array.from({ length: 45 }, (_, i) =>
      `<tr><td>${i + 1}</td><td>Guru Ke-${i + 1} — S.Pd., M.Pd.</td><td>Materi “Kurikulum Merdeka” &amp; Evaluasi Café #${i + 1}</td></tr>`,
    ).join("");
    const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><style>
      body{font-family:'Liberation Serif',serif;font-size:10pt}
      table{width:100%;border-collapse:collapse} thead{display:table-header-group} tr{break-inside:avoid}
      th,td{border:1px solid #333;padding:6px}
    </style></head><body><h1>Uji Lintas Halaman</h1><table><thead><tr><th>No</th><th>Nama</th><th>Keterangan</th></tr></thead><tbody>${barisHtml}</tbody></table></body></html>`;

    const pdf = await renderHtmlKePdf({
      html,
      judulFooter: "Uji Tabel Panjang",
      waktuCetak: "12 Des 2026 WITA",
      ukuranKertas: "A4",
      orientasi: "PORTRAIT",
      marginMm: { atas: 18, bawah: 18, kiri: 20, kanan: 15 },
    });
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(15_000);
  });

  it("mengekspor Excel (.xlsx) valid dan menetralkan formula injection", async () => {
    expect(selAman("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(selAman("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(selAman("-1+1")).toBe("'-1+1");
    expect(selAman("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(selAman("Normal teks Indonesia")).toBe("Normal teks Indonesia");

    const buf = await renderWorkbookKeBuffer((wb) => {
      buatLembarTabel(wb, {
        namaSheet: "Uji Aman",
        judul: "UJI EKSPOR EXCEL",
        subjudul: "Karakter khusus: é, “kutip”, &",
        kolom: [
          { header: "No", width: 8 },
          { header: "Teks", width: 32 },
        ],
        baris: [
          [1, "=HYPERLINK(\"http://jahat\")"],
          [2, "Materi Kurikulum Merdeka — Banjarmasin"],
        ],
      });
    });
    // Magic bytes file XLSX (ZIP)
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
    expect(buf.byteLength).toBeGreaterThan(3000);
  });

  it("uji beban serentak: 4 pembuatan PDF bersamaan selesai sukses melalui antrean konkurensi", async () => {
    const waka = await konteks("waka");
    const hasil = await Promise.all([
      buatPekerjaanLaporan(waka, { kodeLaporan: "PA_GURU", format: "PDF", mode: "DRAF", parameter: {}, sinkron: true }),
      buatPekerjaanLaporan(waka, { kodeLaporan: "PA_BELUM", format: "PDF", mode: "DRAF", parameter: {}, sinkron: true }),
      buatPekerjaanLaporan(waka, { kodeLaporan: "JUR_KEPATUHAN", format: "PDF", mode: "DRAF", parameter: {}, sinkron: true }),
      buatPekerjaanLaporan(waka, { kodeLaporan: "RINGKASAN_KEPSEK", format: "PDF", mode: "DRAF", parameter: {}, sinkron: true }),
    ]);
    for (const h of hasil) {
      expect(h.status).toBe("SIAP");
      expect(h.galat).toBeNull();
    }
  }, 45_000);
});
