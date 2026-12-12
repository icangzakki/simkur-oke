import type { Prisma } from "@prisma/client";
import type { KonteksPengguna } from "@/server/session";

/**
 * Cakupan kewajiban yang boleh diakses sebuah akun (dipakai di SETIAP query daftar dan detail).
 * null = tidak punya akses sama sekali (mis. Admin). Gabungan peran ditangani dengan OR.
 */
export function cakupanKewajiban(p: Pick<KonteksPengguna, "id" | "peran" | "jurusanKajur">): Prisma.KewajibanWhereInput | null {
  if (p.peran.includes("KEPSEK") || p.peran.includes("WAKA_KURIKULUM")) return {};
  const atau: Prisma.KewajibanWhereInput[] = [];
  if (p.peran.includes("GURU")) atau.push({ pengampu: { guruId: p.id } });
  if (p.peran.includes("KAJUR") && p.jurusanKajur.length) atau.push({ pengampu: { rombel: { jurusanId: { in: p.jurusanKajur } } } });
  return atau.length ? { OR: atau } : null;
}

export const kewajibanDiinclude = {
  pengampu: { include: { mapel: true, rombel: { include: { jurusan: true } }, guru: { include: { pengguna: true } }, semester: { include: { tahunAjaran: true } } } },
  dokumenWajib: { include: { jenisDokumen: true } },
} satisfies Prisma.KewajibanInclude;

/** Memuat satu kewajiban hanya bila akun berhak. Mengembalikan null (→ 404) bila tidak. */
export async function muatKewajibanBerhak(db: Prisma.TransactionClient, p: KonteksPengguna, id: number) {
  const cakupan = cakupanKewajiban(p);
  if (!cakupan) return null;
  return db.kewajiban.findFirst({ where: { AND: [{ id }, cakupan] }, include: kewajibanDiinclude });
}
