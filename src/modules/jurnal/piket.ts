import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { dateKeYmd, tanggalWita, validYmd, ymdKeDate } from "@/lib/wita";

/**
 * Memeriksa apakah akun ini memiliki izin Guru Piket pada tanggal WITA tertentu (bawaan: hari ini WITA).
 * Di luar hari bertugas, izin piket otomatis tidak berlaku.
 */
export async function isPiketPadaTanggal(penggunaId: string, ymd = tanggalWita()): Promise<boolean> {
  const ada = await db.piketJadwal.findUnique({
    where: { tanggal_penggunaId: { tanggal: ymdKeDate(ymd), penggunaId } },
    select: { id: true },
  });
  return !!ada;
}

export async function tetapkanPiket(
  waka: KonteksPengguna,
  tanggalYmd: string,
  penggunaId: string,
): Promise<{ ok: true } | { ok: false; galat: string }> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return { ok: false, galat: "Hanya Waka Kurikulum yang dapat mengatur jadwal piket." };
  if (!validYmd(tanggalYmd)) return { ok: false, galat: "Tanggal piket tidak valid." };
  const target = await db.pengguna.findUnique({ where: { id: penggunaId }, include: { peran: { include: { peran: true } } } });
  if (!target || !target.aktif) return { ok: false, galat: "Pengguna tidak ditemukan atau nonaktif." };
  if (target.peran.every((x) => x.peran.kode === "ADMIN")) {
    return { ok: false, galat: "Akun Admin tidak dapat ditugaskan sebagai Guru Piket." };
  }

  const tgl = ymdKeDate(tanggalYmd);
  await db.$transaction(async (tx) => {
    await tx.piketJadwal.upsert({
      where: { tanggal_penggunaId: { tanggal: tgl, penggunaId } },
      update: { ditetapkanOleh: waka.id },
      create: { tanggal: tgl, penggunaId, ditetapkanOleh: waka.id },
    });
    await tx.jurnalLog.create({
      data: {
        entitas: "PIKET",
        entitasId: `${tanggalYmd}:${penggunaId}`,
        aksi: "PIKET_DITETAPKAN",
        aktorId: waka.id,
        peranAktor: "WAKA_KURIKULUM",
        sesudah: { tanggal: tanggalYmd, penggunaId, nama: target.nama },
      },
    });
  });
  return { ok: true };
}

export async function hapusPiket(waka: KonteksPengguna, id: number): Promise<{ ok: true } | { ok: false; galat: string }> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return { ok: false, galat: "Hanya Waka Kurikulum yang dapat mengatur jadwal piket." };
  const lama = await db.piketJadwal.findUnique({ where: { id } });
  if (!lama) return { ok: false, galat: "Jadwal piket tidak ditemukan." };
  await db.$transaction(async (tx) => {
    await tx.piketJadwal.delete({ where: { id } });
    await tx.jurnalLog.create({
      data: {
        entitas: "PIKET",
        entitasId: `${dateKeYmd(lama.tanggal)}:${lama.penggunaId}`,
        aksi: "PIKET_DIHAPUS",
        aktorId: waka.id,
        peranAktor: "WAKA_KURIKULUM",
        sebelum: { tanggal: dateKeYmd(lama.tanggal), penggunaId: lama.penggunaId },
      },
    });
  });
  return { ok: true };
}
