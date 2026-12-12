import type { PrismaClient } from "@prisma/client";
import { tanggalWita, ymdKeDate } from "../src/lib/wita";

/** Mengisi jadwal pelajaran contoh v1, contoh hari libur, dan jadwal piket hari ini (idempotent). */
export async function seedJurnalContoh(
  db: PrismaClient,
  semesterId: number,
  wakaId: string,
  idByEmail: Record<string, string>,
  mapelByKode: Record<string, number>,
  rombelByNama: Record<string, number>,
) {
  const berlakuMulai = ymdKeDate("2025-07-14");
  const adaVersi = await db.jadwalVersi.findUnique({
    where: { semesterId_berlakuMulai: { semesterId, berlakuMulai } },
  });

  if (!adaVersi) {
    const pengampu = await db.pengampu.findMany({ where: { semesterId } });
    const pKey = new Map(pengampu.map((p) => [`${p.guruId}|${p.mapelId}|${p.rombelId}`, p.id]));

    // Slot contoh Senin(1)..Jumat(5) agar setiap hari kerja ada jam mengajar untuk diuji
    // [hari, jamKe, mulai, selesai, emailGuru, kodeMapel, namaRombel, ruang]
    const slots: [number, number, string, string, string, string, string, string][] = [
      // Senin
      [1, 1, "07:30", "09:00", "siti@contoh.sch.id", "MTK", "X TKJ 1", "R.101"],
      [1, 2, "09:15", "10:45", "siti@contoh.sch.id", "MTK", "X TBSM 1", "R.102"],
      [1, 1, "07:30", "09:00", "kajur.tkj@contoh.sch.id", "ASJ", "XI TKJ 1", "Lab TKJ 1"],
      [1, 2, "09:15", "10:45", "eko@contoh.sch.id", "TLJ", "XI TKJ 1", "Lab TKJ 2"],
      [1, 1, "07:30", "09:00", "joko@contoh.sch.id", "EFI", "XI TBSM 1", "Bengkel TBSM"],
      // Selasa
      [2, 1, "07:30", "09:00", "dewi@contoh.sch.id", "BIN", "XI TKJ 1", "R.103"],
      [2, 2, "09:15", "10:45", "dewi@contoh.sch.id", "BIN", "XI TBSM 1", "R.104"],
      [2, 1, "07:30", "09:00", "kajur.tbsm@contoh.sch.id", "PSM", "X TBSM 1", "Bengkel TBSM"],
      [2, 2, "09:15", "10:45", "siti@contoh.sch.id", "MTK", "X TKJ 1", "R.101"],
      // Rabu
      [3, 1, "07:30", "09:00", "eko@contoh.sch.id", "TLJ", "XI TKJ 1", "Lab TKJ 2"],
      [3, 2, "09:15", "10:45", "kajur.tkj@contoh.sch.id", "ASJ", "XI TKJ 1", "Lab TKJ 1"],
      [3, 1, "07:30", "09:00", "siti@contoh.sch.id", "MTK", "X TBSM 1", "R.102"],
      [3, 2, "09:15", "10:45", "joko@contoh.sch.id", "EFI", "XI TBSM 1", "Bengkel TBSM"],
      // Kamis
      [4, 1, "07:30", "09:00", "siti@contoh.sch.id", "MTK", "X TKJ 1", "R.101"],
      [4, 2, "09:15", "10:45", "dewi@contoh.sch.id", "BIN", "XI TKJ 1", "R.103"],
      [4, 1, "07:30", "09:00", "kajur.tbsm@contoh.sch.id", "PSM", "X TBSM 1", "Bengkel TBSM"],
      // Jumat
      [5, 1, "07:30", "09:00", "eko@contoh.sch.id", "TLJ", "XI TKJ 1", "Lab TKJ 2"],
      [5, 2, "09:15", "10:45", "joko@contoh.sch.id", "EFI", "XI TBSM 1", "Bengkel TBSM"],
      [5, 1, "07:30", "09:00", "dewi@contoh.sch.id", "BIN", "XI TBSM 1", "R.104"],
    ];

    const v = await db.jadwalVersi.create({
      data: { semesterId, nama: "Jadwal Ganjil 2025/2026 v1", berlakuMulai, sumber: "CSV", diimporOleh: wakaId },
    });
    await db.jadwalSlot.createMany({
      data: slots.map(([hari, jamKe, jamMulai, jamSelesai, email, kodeMapel, namaRombel, ruang]) => {
        const guruId = idByEmail[email];
        const mapelId = mapelByKode[kodeMapel];
        const rombelId = rombelByNama[namaRombel];
        return {
          versiId: v.id, hari, jamKe, jamMulai, jamSelesai, guruId, mapelId, rombelId,
          pengampuId: pKey.get(`${guruId}|${mapelId}|${rombelId}`) ?? null, ruang,
        };
      }),
    });
  }

  // Contoh hari libur di kalender akademik
  await db.kalenderHari.upsert({
    where: { tanggal: ymdKeDate("2025-08-17") },
    update: {},
    create: { tanggal: ymdKeDate("2025-08-17"), semesterId, jenis: "LIBUR", keterangan: "Hari Kemerdekaan RI", diubahOleh: wakaId },
  });

  // Contoh jadwal piket hari ini WITA untuk dewi@contoh.sch.id
  const hariIni = ymdKeDate(tanggalWita());
  const dewiId = idByEmail["dewi@contoh.sch.id"];
  if (dewiId) {
    await db.piketJadwal.upsert({
      where: { tanggal_penggunaId: { tanggal: hariIni, penggunaId: dewiId } },
      update: {},
      create: { tanggal: hariIni, penggunaId: dewiId, ditetapkanOleh: wakaId },
    });
  }
}
