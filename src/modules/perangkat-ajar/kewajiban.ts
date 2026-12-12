import type { Prisma } from "@prisma/client";

/** Membuat kewajiban untuk semua pengampu × dokumen wajib pada semester. Aman dipanggil berulang. */
export async function buatKewajibanSemester(tx: Prisma.TransactionClient, semesterId: number) {
  const [pengampu, wajib] = await Promise.all([
    tx.pengampu.findMany({ where: { semesterId }, select: { id: true } }),
    tx.dokumenWajib.findMany({ where: { semesterId }, select: { id: true } }),
  ]);
  const data = pengampu.flatMap((p) => wajib.map((w) => ({ pengampuId: p.id, dokumenWajibId: w.id })));
  if (data.length === 0) return 0;
  const hasil = await tx.kewajiban.createMany({ data, skipDuplicates: true });
  return hasil.count;
}
