import type { JenisHariKalender } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { dateKeYmd, geserHari, hariIso, rentangTanggal, validYmd, witaKeInstant, ymdKeDate } from "@/lib/wita";
import { bacaPengaturanJurnal } from "./pengaturan";

export type InfoHari = { tanggal: string; jenis: JenisHariKalender; keterangan: string };

/**
 * Menghitung status setiap tanggal pada rentang [mulai..selesai] untuk satu semester.
 * Aturan:
 * 1. Jika ada catatan eksplisit di `kalender_hari`, gunakan jenisnya.
 * 2. Jika tidak ada: EFEKTIF bila hari ISO termasuk `hariSekolah` dan berada dalam rentang semester; selain itu LIBUR.
 */
export async function petaStatusHari(semesterId: number, mulai: string, selesai: string): Promise<Map<string, InfoHari>> {
  const [semester, pengaturan, khusus] = await Promise.all([
    db.semester.findUnique({ where: { id: semesterId } }),
    bacaPengaturanJurnal(),
    db.kalenderHari.findMany({
      where: { tanggal: { gte: ymdKeDate(mulai), lte: ymdKeDate(selesai) } },
    }),
  ]);

  const petaKhusus = new Map(khusus.map((k) => [dateKeYmd(k.tanggal), k]));
  const semMulai = semester?.mulai ? dateKeYmd(semester.mulai) : null;
  const semSelesai = semester?.selesai ? dateKeYmd(semester.selesai) : null;
  const hariSekolah = new Set(pengaturan.hariSekolah);

  const hasil = new Map<string, InfoHari>();
  for (const tgl of rentangTanggal(mulai, selesai)) {
    const k = petaKhusus.get(tgl);
    if (k) {
      hasil.set(tgl, { tanggal: tgl, jenis: k.jenis, keterangan: k.keterangan });
      continue;
    }
    const dalamSemester = (!semMulai || tgl >= semMulai) && (!semSelesai || tgl <= semSelesai);
    const efektif = dalamSemester && hariSekolah.has(hariIso(tgl));
    hasil.set(tgl, {
      tanggal: tgl,
      jenis: efektif ? "EFEKTIF" : "LIBUR",
      keterangan: efektif ? "" : dalamSemester ? "Akhir pekan" : "Di luar rentang semester",
    });
  }
  return hasil;
}

export async function statusHari(semesterId: number, ymd: string): Promise<InfoHari> {
  const peta = await petaStatusHari(semesterId, ymd, ymd);
  return peta.get(ymd) ?? { tanggal: ymd, jenis: "LIBUR", keterangan: "" };
}

/**
 * Menghitung batas waktu pengiriman jurnal (pukul 23:59:59 WITA pada hari efektif ke-N setelah `tanggal`).
 * Hari libur dan tanpa KBM dilewati.
 */
export async function batasWaktuJurnal(semesterId: number, tanggalYmd: string, hariEfektifTambahan: number): Promise<Date> {
  if (hariEfektifTambahan <= 0) return witaKeInstant(tanggalYmd, "23:59", "59");
  // Ambil jendela cukup lebar (hingga 30 hari kalender ke depan) dalam satu query
  const akhirCek = geserHari(tanggalYmd, Math.max(21, hariEfektifTambahan * 4));
  const peta = await petaStatusHari(semesterId, geserHari(tanggalYmd, 1), akhirCek);
  let sisa = hariEfektifTambahan;
  let target = tanggalYmd;
  let cur = geserHari(tanggalYmd, 1);
  while (sisa > 0 && cur <= akhirCek) {
    const info = peta.get(cur);
    if (info?.jenis === "EFEKTIF") {
      target = cur;
      sisa--;
    }
    cur = geserHari(cur, 1);
  }
  return witaKeInstant(target, "23:59", "59");
}

export async function simpanKalenderHari(
  waka: KonteksPengguna,
  data: { semesterId: number; tanggal: string; jenis: JenisHariKalender; keterangan: string },
): Promise<{ ok: true } | { ok: false; galat: string }> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return { ok: false, galat: "Hanya Waka Kurikulum yang dapat mengelola kalender akademik." };
  if (!validYmd(data.tanggal)) return { ok: false, galat: "Tanggal tidak valid." };
  const tgl = ymdKeDate(data.tanggal);
  const ket = data.keterangan.trim();

  await db.$transaction(async (tx) => {
    const lama = await tx.kalenderHari.findUnique({ where: { tanggal: tgl } });
    await tx.kalenderHari.upsert({
      where: { tanggal: tgl },
      update: { semesterId: data.semesterId, jenis: data.jenis, keterangan: ket, diubahOleh: waka.id },
      create: { tanggal: tgl, semesterId: data.semesterId, jenis: data.jenis, keterangan: ket, diubahOleh: waka.id },
    });
    await tx.jurnalLog.create({
      data: {
        entitas: "KALENDER",
        entitasId: data.tanggal,
        aksi: lama ? "KALENDER_DIUBAH" : "KALENDER_DITAMBAH",
        aktorId: waka.id,
        peranAktor: "WAKA_KURIKULUM",
        sebelum: lama ? { jenis: lama.jenis, keterangan: lama.keterangan } : undefined,
        sesudah: { tanggal: data.tanggal, jenis: data.jenis, keterangan: ket },
      },
    });
  });
  return { ok: true };
}

export async function hapusKalenderHari(waka: KonteksPengguna, id: number): Promise<{ ok: true } | { ok: false; galat: string }> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return { ok: false, galat: "Hanya Waka Kurikulum yang dapat mengelola kalender akademik." };
  const lama = await db.kalenderHari.findUnique({ where: { id } });
  if (!lama) return { ok: false, galat: "Entri kalender tidak ditemukan." };
  await db.$transaction(async (tx) => {
    await tx.kalenderHari.delete({ where: { id } });
    await tx.jurnalLog.create({
      data: {
        entitas: "KALENDER",
        entitasId: dateKeYmd(lama.tanggal),
        aksi: "KALENDER_DIHAPUS",
        aktorId: waka.id,
        peranAktor: "WAKA_KURIKULUM",
        sebelum: { tanggal: dateKeYmd(lama.tanggal), jenis: lama.jenis, keterangan: lama.keterangan },
      },
    });
  });
  return { ok: true };
}
