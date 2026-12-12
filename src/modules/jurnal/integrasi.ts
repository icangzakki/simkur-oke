import { db } from "@/server/db";
import { formatTanggalSingkat, hariIso, jamTumpangTindih, jamWita, tanggalWita, ymdKeDate } from "@/lib/wita";
import { ambilVersiBerlaku } from "./jadwal";

/**
 * Integrasi Tahap 2 (Supervisi) <-> Tahap 3 (Jurnal & Pengganti):
 * Memeriksa apakah guru terjadwal di rombel & jam supervisi menurut jadwal pelajaran,
 * dan memberi peringatan bila guru tercatat berhalangan pada tanggal tersebut.
 * Mengembalikan daftar pesan peringatan lembut (bukan pemblokiran).
 */
export async function cekJadwalDanBerhalanganUntukSupervisi(params: {
  semesterId: number;
  guruId: string;
  rombelId: number | null;
  mulai: Date;
  selesai: Date;
}): Promise<string[]> {
  const peringatan: string[] = [];
  const tglYmd = tanggalWita(params.mulai);
  const jamMulai = jamWita(params.mulai);
  const jamSelesai = jamWita(params.selesai);
  const tglDate = ymdKeDate(tglYmd);

  const [berhalangan, versi] = await Promise.all([
    db.berhalangan.findFirst({
      where: {
        guruId: params.guruId,
        tanggalMulai: { lte: tglDate },
        tanggalSelesai: { gte: tglDate },
        jam: { some: { tanggal: tglDate, status: { not: "DIBATALKAN" } } },
      },
      select: { kategori: true },
    }),
    ambilVersiBerlaku(params.semesterId, tglYmd),
  ]);

  if (berhalangan) {
    peringatan.push(`Peringatan: guru tercatat berhalangan (${berhalangan.kategori}) pada ${formatTanggalSingkat(tglYmd)}.`);
  }

  if (params.rombelId && versi) {
    const hari = hariIso(tglYmd);
    const slotGuru = await db.jadwalSlot.findMany({
      where: { versiId: versi.id, hari, guruId: params.guruId },
      include: { rombel: true },
    });
    const cocok = slotGuru.some(
      (s) => s.rombelId === params.rombelId && jamTumpangTindih(s.jamMulai, s.jamSelesai, jamMulai, jamSelesai),
    );
    if (!cocok) {
      peringatan.push(
        `Peringatan: menurut jadwal pelajaran (${versi.nama}), guru tidak terjadwal mengajar rombel ini pada ${formatTanggalSingkat(tglYmd)} pukul ${jamMulai}–${jamSelesai} WITA.`,
      );
    }
  }

  return peringatan;
}
