import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Semua tes ini berjalan di database uji (lihat scripts/siapkan-db-uji.sh, npm run test:db).
if (!process.env.DATABASE_URL?.includes("simkur_test")) {
  throw new Error("Tes siklus hanya boleh dijalankan pada database simkur_test. Gunakan: npm run test:db");
}
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "simkur-uji-"));

let pelaku: Awaited<ReturnType<typeof konteks>> | null = null;
vi.mock("@/server/session", () => ({ getPengguna: async () => pelaku }));

import { db } from "@/server/db";
import { ubahStatus } from "@/modules/perangkat-ajar/alur";
import { GET as unduh } from "@/app/api/berkas/[versiId]/route";
import { POST as unggah } from "@/app/api/kewajiban/[id]/versi/route";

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
const EXE = Buffer.from("MZ\x90\x00\x03\x00\x00\x00 bukan dokumen");
const berkasForm = (buf: Buffer, nama: string) => { const f = new FormData(); f.append("berkas", new File([new Uint8Array(buf)], nama)); return f; };
const kirim = (id: number, buf: Buffer, nama: string) =>
  unggah(new Request("http://x/api", { method: "POST", body: berkasForm(buf, nama) }), { params: Promise.resolve({ id: String(id) }) });
const ambil = (versiId: number) => unduh(new Request("http://x/api"), { params: Promise.resolve({ versiId: String(versiId) }) });

const kewajibanDari = (guru: string, mapel: string, rombel: string, jenis = "ATP") =>
  db.kewajiban.findFirstOrThrow({
    where: { pengampu: { guru: { pengguna: { email: `${guru}@contoh.sch.id` } }, mapel: { kode: mapel }, rombel: { nama: rombel } }, dokumenWajib: { jenisDokumen: { kode: jenis } } },
  });

afterAll(() => db.$disconnect());
beforeAll(async () => { pelaku = null; });

describe("siklus penuh: unggah → telaah → verifikasi → sah", () => {
  let id: number;
  it("guru mengunggah PDF lalu mengajukan", async () => {
    id = (await kewajibanDari("siti", "MTK", "X TKJ 1")).id;
    await sebagai("siti");
    const res = await kirim(id, PDF, "atp.pdf");
    expect(res.status).toBe(200);
    expect(await ubahStatus(pelaku!, id, "AJUKAN")).toEqual({ ok: true });
    expect((await db.kewajiban.findUniqueOrThrow({ where: { id } })).status).toBe("DIAJUKAN");
  });

  it("peran yang salah ditolak di tiap tahap", async () => {
    for (const [email, aksi] of [["waka", "MULAI_TELAAH"], ["kepsek", "MULAI_TELAAH"], ["kajur.tbsm", "MULAI_TELAAH"], ["admin", "MULAI_TELAAH"], ["eko", "MULAI_TELAAH"]] as const) {
      const r = await ubahStatus(await sebagai(email), id, aksi);
      expect(r.ok, `${email} tidak boleh menelaah`).toBe(false);
    }
    expect((await db.kewajiban.findUniqueOrThrow({ where: { id } })).status).toBe("DIAJUKAN");
  });

  it("Kajur menelaah, mengembalikan tanpa catatan ditolak, dengan catatan → Revisi", async () => {
    await sebagai("kajur.tkj");
    expect((await ubahStatus(pelaku!, id, "MULAI_TELAAH")).ok).toBe(true);
    const kosong = await ubahStatus(pelaku!, id, "KEMBALIKAN", "   ");
    expect(kosong).toEqual({ ok: false, galat: expect.stringContaining("Catatan wajib") });
    expect((await ubahStatus(pelaku!, id, "KEMBALIKAN", "Sesuaikan dengan CP terbaru.")).ok).toBe(true);
    expect((await db.kewajiban.findUniqueOrThrow({ where: { id } })).status).toBe("REVISI");
  });

  it("guru revisi (versi 2), ajukan ulang, dan dokumen lolos sampai disahkan", async () => {
    await sebagai("siti");
    expect((await kirim(id, PDF, "atp-v2.pdf")).status).toBe(200);
    expect((await db.versiDokumen.count({ where: { kewajibanId: id } }))).toBe(2);
    expect((await ubahStatus(pelaku!, id, "AJUKAN")).ok).toBe(true);
    await sebagai("kajur.tkj");
    expect((await ubahStatus(pelaku!, id, "MULAI_TELAAH")).ok).toBe(true);
    expect((await ubahStatus(pelaku!, id, "TERUSKAN_KE_WAKA")).ok).toBe(true);
    // Kepsek belum boleh mengesahkan sebelum Waka memverifikasi
    expect((await ubahStatus(await sebagai("kepsek"), id, "SAHKAN")).ok).toBe(false);
    expect((await ubahStatus(await sebagai("waka"), id, "VERIFIKASI")).ok).toBe(true);
    expect((await ubahStatus(await sebagai("kepsek"), id, "SAHKAN")).ok).toBe(true);
    expect((await db.kewajiban.findUniqueOrThrow({ where: { id } })).status).toBe("DISAHKAN");
  });

  it("log mencatat setiap perubahan lengkap (siapa, dari, ke, catatan) dan tidak bisa diubah/dihapus", async () => {
    const log = await db.logStatus.findMany({ where: { kewajibanId: id }, orderBy: { id: "asc" } });
    expect(log.map((l) => `${l.dariStatus}>${l.keStatus}`)).toEqual([
      "BELUM>DIAJUKAN", "DIAJUKAN>TELAAH_KAJUR", "TELAAH_KAJUR>REVISI", "REVISI>DIAJUKAN",
      "DIAJUKAN>TELAAH_KAJUR", "TELAAH_KAJUR>VERIFIKASI_WAKA", "VERIFIKASI_WAKA>MENUNGGU_PENGESAHAN", "MENUNGGU_PENGESAHAN>DISAHKAN",
    ]);
    expect(log[2].catatan).toBe("Sesuaikan dengan CP terbaru.");
    expect(log[2].peranAktor).toBe("KAJUR");
    await expect(db.$executeRaw`UPDATE log_status SET catatan = 'diubah'`).rejects.toThrow(/append-only/);
    await expect(db.$executeRaw`DELETE FROM log_status`).rejects.toThrow(/append-only/);
    await expect(db.$executeRaw`UPDATE versi_dokumen SET nama_asli = 'x'`).rejects.toThrow(/append-only/);
  });

  it("CHECK database menolak REVISI tanpa catatan walau lewat SQL langsung", async () => {
    const k = await kewajibanDari("dewi", "BIN", "XI TKJ 1");
    const aktor = (await db.pengguna.findFirstOrThrow({ where: { email: "kajur.tkj@contoh.sch.id" } })).id;
    await expect(db.logStatus.create({ data: { kewajibanId: k.id, dariStatus: "TELAAH_KAJUR", keStatus: "REVISI", aktorId: aktor, peranAktor: "KAJUR", catatan: "  " } })).rejects.toThrow();
  });
});

describe("benturan kepentingan", () => {
  it("Kajur tidak menelaah dokumennya sendiri: tahap telaah dilewati otomatis, tercatat", async () => {
    const k = await kewajibanDari("kajur.tkj", "ASJ", "XI TKJ 1");
    await sebagai("kajur.tkj");
    expect((await kirim(k.id, PDF, "atp.pdf")).status).toBe(200);
    expect((await ubahStatus(pelaku!, k.id, "AJUKAN")).ok).toBe(true);
    expect((await db.kewajiban.findUniqueOrThrow({ where: { id: k.id } })).status).toBe("VERIFIKASI_WAKA");
    const log = await db.logStatus.findMany({ where: { kewajibanId: k.id }, orderBy: { id: "asc" } });
    expect(log[1].catatan).toContain("dilewati otomatis");
    expect((await ubahStatus(pelaku!, k.id, "MULAI_TELAAH")).ok).toBe(false);
  });
});

describe("kerahasiaan unggah dan unduh berkas (URL/API langsung)", () => {
  let sitiDok: number;
  let versiId: number;
  beforeAll(async () => {
    const k = await kewajibanDari("siti", "MTK", "X TBSM 1", "KKTP"); // jurusan TBSM
    sitiDok = k.id;
    await sebagai("siti");
    expect((await kirim(sitiDok, PDF, "kktp.pdf")).status).toBe(200);
    versiId = (await db.versiDokumen.findFirstOrThrow({ where: { kewajibanId: sitiDok } })).id;
  });

  it("unggah: isi bukan PDF/DOCX ditolak walau ekstensi .pdf", async () => {
    await sebagai("siti");
    expect((await kirim(sitiDok, EXE, "kktp.pdf")).status).toBe(415);
  });
  it("unggah: guru lain, admin, dan Kajur bukan pemilik ditolak", async () => {
    expect((await (await sebagai("dewi"), kirim(sitiDok, PDF, "x.pdf"))).status).toBe(404);
    expect((await (await sebagai("admin"), kirim(sitiDok, PDF, "x.pdf"))).status).toBe(404);
    expect((await (await sebagai("kajur.tbsm"), kirim(sitiDok, PDF, "x.pdf"))).status).toBe(403);
  });
  it("unggah: tanpa login = 401", async () => {
    await sebagai(null);
    expect((await kirim(sitiDok, PDF, "x.pdf")).status).toBe(401);
  });

  it("unduh: pemilik, Kajur jurusan itu, Waka, Kepsek boleh", async () => {
    for (const u of ["siti", "kajur.tbsm", "waka", "kepsek"]) {
      await sebagai(u);
      const res = await ambil(versiId);
      expect(res.status, u).toBe(200);
      expect(res.headers.get("content-disposition")).toContain("attachment");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(Buffer.from(await res.arrayBuffer()).equals(PDF)).toBe(true);
    }
    expect(await db.logAksesBerkas.count({ where: { versiId } })).toBe(4);
  });
  it("unduh: guru lain, Kajur jurusan lain, Admin, dan tanpa login DITOLAK", async () => {
    for (const [u, kode] of [["dewi", 404], ["eko", 404], ["kajur.tkj", 404], ["admin", 404], [null, 401]] as const) {
      await sebagai(u);
      expect((await ambil(versiId)).status, String(u)).toBe(kode);
    }
  });
  it("unduh: id berkas tidak valid / tidak ada = 404", async () => {
    await sebagai("waka");
    expect((await ambil(99999999)).status).toBe(404);
    expect((await unduh(new Request("http://x"), { params: Promise.resolve({ versiId: "../../etc/passwd" }) })).status).toBe(404);
  });
});
