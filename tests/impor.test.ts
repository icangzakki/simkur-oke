import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { prosesImpor } from "@/server/impor/jenis";

// Uji integrasi: butuh database lokal yang sudah dimigrasi + seed.
describe("impor CSV", () => {
  afterAll(async () => {
    await db.mapel.deleteMany({ where: { kode: { startsWith: "ZZ" } } });
    await db.jurusan.deleteMany({ where: { kode: "ZZT" } });
    await db.$disconnect();
  });

  it("memberi galat per baris dan tidak menyimpan apa pun bila ada baris salah", async () => {
    const admin = await db.pengguna.findFirstOrThrow({ where: { email: "admin@contoh.sch.id" } });
    const csv = ["kode,nama,kelompok,kode_jurusan", "ZZ1,Mapel Baik,Umum,", "ZZ2,Mapel Salah,Aneh,", "ZZ3,Jurusan Hilang,Kejuruan,XXX", "ZZ1,Duplikat,Umum,"].join("\n");
    const r = await prosesImpor("mapel", csv, { terapkan: true, oleh: admin.id });
    expect(r.ok).toBe(false);
    expect(r.diterapkan).toBe(false);
    expect(r.galat.map((g) => [g.baris, g.kolom])).toEqual([[3, "kelompok"], [4, "kode_jurusan"], [5, "kode"]]);
    expect(await db.mapel.count({ where: { kode: { startsWith: "ZZ" } } })).toBe(0);
  });

  it("mode periksa tidak menyimpan, mode terapkan menyimpan", async () => {
    const admin = await db.pengguna.findFirstOrThrow({ where: { email: "admin@contoh.sch.id" } });
    const csv = "kode,nama\nZZT,Jurusan Uji";
    const periksa = await prosesImpor("jurusan", csv, { terapkan: false, oleh: admin.id });
    expect(periksa.ok).toBe(true);
    expect(await db.jurusan.count({ where: { kode: "ZZT" } })).toBe(0);
    const terapkan = await prosesImpor("jurusan", csv, { terapkan: true, oleh: admin.id });
    expect(terapkan.diterapkan).toBe(true);
    expect(await db.jurusan.count({ where: { kode: "ZZT" } })).toBe(1);
  });
});
