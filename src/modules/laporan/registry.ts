import type { KonteksPengguna } from "@/server/session";
import { laporanPaBelum, laporanPaGuru, laporanPaJurusan } from "./jenis/perangkat-ajar";
import { laporanSupHasil, laporanSupRekap, laporanSupRtl } from "./jenis/supervisi";
import { laporanJurAbsensi, laporanJurBuku, laporanJurKepatuhan, laporanJurPengganti } from "./jenis/jurnal";
import { laporanRingkasanKepsek } from "./jenis/pimpinan";
import type { DefinisiLaporan } from "./tipe";

/**
 * Registry terpusat katalog laporan (Tahap 4).
 * Laporan baru (termasuk modul musiman di masa depan: rapor, ujian, PKL) cukup didaftarkan di array ini
 * tanpa mengubah mesin pembuat PDF/Excel, penomoran, maupun alur penerbitan.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SEMUA_LAPORAN: DefinisiLaporan<any>[] = [
  laporanPaGuru,
  laporanPaJurusan,
  laporanPaBelum,
  laporanSupHasil,
  laporanSupRekap,
  laporanSupRtl,
  laporanJurKepatuhan,
  laporanJurPengganti,
  laporanJurAbsensi,
  laporanJurBuku,
  laporanRingkasanKepsek,
];

const PETA_LAPORAN = new Map(SEMUA_LAPORAN.map((l) => [l.kode, l]));

export function cariLaporan(kode: string) {
  return PETA_LAPORAN.get(kode) ?? null;
}

/** Mengembalikan daftar laporan yang boleh diakses pengguna. Admin selalu mendapat array kosong. */
export function daftarLaporanUntukPengguna(pengguna: Pick<KonteksPengguna, "peran">) {
  if (pengguna.peran.every((r) => r === "ADMIN")) return [];
  return SEMUA_LAPORAN.filter((l) => l.peranDiizinkan.some((p) => pengguna.peran.includes(p)));
}

export function peranUtamaUntukLaporan(pengguna: Pick<KonteksPengguna, "peran">, def: DefinisiLaporan) {
  const prioritas = ["WAKA_KURIKULUM", "KEPSEK", "KAJUR", "GURU"] as const;
  for (const p of prioritas) {
    if (pengguna.peran.includes(p) && def.peranDiizinkan.includes(p)) return p;
  }
  return null;
}
