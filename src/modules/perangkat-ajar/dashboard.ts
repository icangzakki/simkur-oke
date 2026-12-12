import type { Prisma, StatusKewajiban } from "@prisma/client";
import { db } from "@/server/db";

export type BarisKewajiban = {
  id: number;
  status: StatusKewajiban;
  tenggat: Date;
  guruId: string;
  guruNama: string;
  jurusanId: number;
  jurusanNama: string;
  mapel: string;
  rombel: string;
  jenis: string;
  diubahAt: Date;
};

export async function ambilBaris(cakupan: Prisma.KewajibanWhereInput, semesterId: number | null, jurusanId?: number | null): Promise<BarisKewajiban[]> {
  if (semesterId === null) return [];
  const rows = await db.kewajiban.findMany({
    where: {
      AND: [cakupan, { dokumenWajib: { semesterId } }, jurusanId ? { pengampu: { rombel: { jurusanId } } } : {}],
    },
    select: {
      id: true, status: true, statusDiubahAt: true,
      dokumenWajib: { select: { tenggat: true, jenisDokumen: { select: { nama: true } } } },
      pengampu: { select: { guruId: true, guru: { select: { pengguna: { select: { nama: true } } } }, mapel: { select: { nama: true } }, rombel: { select: { nama: true, jurusan: { select: { id: true, nama: true } } } } } },
    },
    orderBy: { statusDiubahAt: "asc" },
  });
  return rows.map((r) => ({
    id: r.id, status: r.status, tenggat: r.dokumenWajib.tenggat, diubahAt: r.statusDiubahAt,
    guruId: r.pengampu.guruId, guruNama: r.pengampu.guru.pengguna.nama,
    jurusanId: r.pengampu.rombel.jurusan.id, jurusanNama: r.pengampu.rombel.jurusan.nama,
    mapel: r.pengampu.mapel.nama, rombel: r.pengampu.rombel.nama, jenis: r.dokumenWajib.jenisDokumen.nama,
  }));
}

/** "Terkumpul" = sudah diajukan (tidak lagi Belum/Revisi). "Disahkan" = lolos seluruh tahap. */
export const terkumpul = (s: StatusKewajiban) => s !== "BELUM" && s !== "REVISI";

export type Rekap = { kunci: number | string; nama: string; total: number; terkumpul: number; disahkan: number };

export function rekapPer(baris: BarisKewajiban[], kunci: (b: BarisKewajiban) => [number | string, string]): Rekap[] {
  const peta = new Map<number | string, Rekap>();
  for (const b of baris) {
    const [k, nama] = kunci(b);
    const r = peta.get(k) ?? { kunci: k, nama, total: 0, terkumpul: 0, disahkan: 0 };
    r.total++;
    if (terkumpul(b.status)) r.terkumpul++;
    if (b.status === "DISAHKAN") r.disahkan++;
    peta.set(k, r);
  }
  return [...peta.values()].sort((a, b) => a.nama.localeCompare(b.nama));
}

export const persen = (a: number, b: number) => (b === 0 ? 0 : (a / b) * 100);

export async function semesterTersedia() {
  return db.semester.findMany({ orderBy: [{ tahunAjaran: { nama: "desc" } }, { jenis: "asc" }], include: { tahunAjaran: true } });
}

export const namaSemester = (s: { jenis: string; tahunAjaran: { nama: string } }) => `${s.jenis === "GANJIL" ? "Ganjil" : "Genap"} ${s.tahunAjaran.nama}`;
