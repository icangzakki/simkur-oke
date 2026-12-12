import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";

/**
 * Integrasi Tahap 1 <-> Tahap 2:
 * Penilai pada supervisi jenis ADMINISTRASI yang aktif/terkunci boleh melihat & mengunduh
 * perangkat ajar milik guru subjek pada semester supervisi tersebut. Admin selalu ditolak.
 */
export async function bolehAksesPerangkatUntukSupervisi(
  pengguna: KonteksPengguna,
  guruId: string,
  semesterId: number,
): Promise<boolean> {
  if (pengguna.peran.every((r) => r === "ADMIN")) return false;
  const ada = await db.supervisi.findFirst({
    where: {
      penilaiId: pengguna.id,
      subjekId: guruId,
      semesterId,
      status: { not: "DIBATALKAN" },
      jenis: { kode: "ADMINISTRASI" },
    },
    select: { id: true },
  });
  return !!ada;
}

/** Mengambil daftar kewajiban + versi terkini guru subjek untuk panel referensi supervisi Administrasi. */
export async function ambilPerangkatAjarSubjek(guruId: string, semesterId: number) {
  const rows = await db.kewajiban.findMany({
    where: { pengampu: { guruId, semesterId } },
    include: {
      dokumenWajib: { include: { jenisDokumen: true } },
      pengampu: { include: { mapel: true, rombel: true } },
      versi: { orderBy: { nomorVersi: "desc" }, take: 1 },
    },
    orderBy: [{ pengampu: { mapel: { nama: "asc" } } }, { dokumenWajib: { jenisDokumenId: "asc" } }],
  });
  return rows.map((r) => ({
    kewajibanId: r.id,
    jenis: r.dokumenWajib.jenisDokumen.nama,
    mapel: r.pengampu.mapel.nama,
    rombel: r.pengampu.rombel.nama,
    status: r.status,
    tenggat: r.dokumenWajib.tenggat,
    versiTerkini: r.versi[0] ?? null,
  }));
}
