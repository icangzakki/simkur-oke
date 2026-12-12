import { cache } from "react";
import { db } from "./db";

/**
 * Cache memori singkat (30 detik) untuk metadata yang sangat jarang berubah
 * (semester aktif & pengaturan). Peran pengguna TIDAK pernah di-cache antar request
 * agar pencabutan peran langsung berlaku.
 */
type Entri<T> = { nilai: T; sampai: number };
const toko = new Map<string, Entri<unknown>>();
const TTL_MS = 30_000;

export async function denganCache<T>(kunci: string, muat: () => Promise<T>, ttlMs = TTL_MS): Promise<T> {
  // Di mode tes, selalu baca langsung dari database agar isolasi tes 100% deterministik.
  if (process.env.VITEST) return muat();
  const ada = toko.get(kunci);
  if (ada && ada.sampai > Date.now()) return ada.nilai as T;
  const nilai = await muat();
  toko.set(kunci, { nilai, sampai: Date.now() + ttlMs });
  return nilai;
}

export function hapusCache(awalan?: string) {
  if (!awalan) return toko.clear();
  for (const k of toko.keys()) {
    if (k.startsWith(awalan)) toko.delete(k);
  }
}

/** Semester aktif (dideduplikasi per request via React cache + TTL 30 detik). */
export const getSemesterAktif = cache(() =>
  denganCache("semester:aktif", () =>
    db.semester.findFirst({ where: { aktif: true }, include: { tahunAjaran: true } }),
  ),
);
