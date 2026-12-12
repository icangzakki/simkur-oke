import { describe, expect, it } from "vitest";
import { parseCsv } from "@/server/impor/csv";
import { bolehLihatJurusan, bolehAksesIsiDokumen, bolehKelolaMaster } from "@/server/policies";

describe("parseCsv", () => {
  it("menolak berkas dengan kolom wajib hilang", () => {
    const r = parseCsv("kode\nTKJ", ["kode", "nama"]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.galat[0].pesan).toContain("nama");
  });

  it("membaca pemisah titik koma dan BOM, nomor baris mengikuti Excel", () => {
    const r = parseCsv("\uFEFFkode;nama\nTKJ;Teknik Komputer\nTBSM;Otomotif", ["kode", "nama"]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.baris.map((b) => b.nomor)).toEqual([2, 3]);
      expect(r.baris[1].data.nama).toBe("Otomotif");
    }
  });

  it("menolak berkas kosong", () => {
    expect(parseCsv("  ", ["kode"]).ok).toBe(false);
  });
});

describe("kebijakan akses", () => {
  const kajurTkj = { peran: ["KAJUR", "GURU"] as never[], jurusanKajur: [1] };
  const admin = { peran: ["ADMIN"] as never[], jurusanKajur: [] };
  const waka = { peran: ["WAKA_KURIKULUM"] as never[], jurusanKajur: [] };

  it("Kajur hanya melihat jurusannya", () => {
    expect(bolehLihatJurusan(kajurTkj, 1)).toBe(true);
    expect(bolehLihatJurusan(kajurTkj, 2)).toBe(false);
  });
  it("Waka melihat semua jurusan", () => expect(bolehLihatJurusan(waka, 99)).toBe(true));
  it("Admin tidak punya akses isi dokumen maupun jurusan", () => {
    expect(bolehAksesIsiDokumen(admin)).toBe(false);
    expect(bolehLihatJurusan(admin, 1)).toBe(false);
    expect(bolehKelolaMaster(admin)).toBe(true);
  });
});
