/**
 * Utilitas tanggal dan waktu konsisten pada zona WITA (Asia/Makassar, UTC+8).
 * Tanggal kalender disimpan di kolom `@db.Date` sebagai 00:00:00 UTC pada tanggal WITA tersebut,
 * sehingga perbandingan tanggal selalu deterministik tanpa bergeser oleh zona server.
 */

const OFFSET_WITA_MS = 8 * 3600_000;
const RE_TGL = /^\d{4}-\d{2}-\d{2}$/;
const RE_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const NAMA_HARI: Record<number, string> = {
  1: "Senin", 2: "Selasa", 3: "Rabu", 4: "Kamis", 5: "Jumat", 6: "Sabtu", 7: "Minggu",
};

/** Mengembalikan tanggal WITA hari ini dalam format YYYY-MM-DD. */
export function tanggalWita(sekarang = new Date()): string {
  return new Date(sekarang.getTime() + OFFSET_WITA_MS).toISOString().slice(0, 10);
}

/** Mengembalikan jam WITA saat ini dalam format HH:MM. */
export function jamWita(sekarang = new Date()): string {
  return new Date(sekarang.getTime() + OFFSET_WITA_MS).toISOString().slice(11, 16);
}

/** Mengubah Date (@db.Date) menjadi string YYYY-MM-DD. */
export function dateKeYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Mengubah YYYY-MM-DD menjadi Date 00:00:00Z untuk kolom `@db.Date`. */
export function ymdKeDate(ymd: string): Date {
  if (!RE_TGL.test(ymd)) throw new Error(`Tanggal tidak valid: ${ymd}`);
  const d = new Date(`${ymd}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== ymd) {
    throw new Error(`Tanggal tidak valid: ${ymd}`);
  }
  return d;
}

export function validYmd(ymd: string): boolean {
  if (!RE_TGL.test(ymd)) return false;
  const d = new Date(`${ymd}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === ymd;
}

export function validJam(jam: string): boolean {
  return RE_JAM.test(jam);
}

/** Hari dalam pekan ISO: 1 = Senin ... 7 = Minggu. */
export function hariIso(ymd: string): number {
  const dow = ymdKeDate(ymd).getUTCDay();
  return dow === 0 ? 7 : dow;
}

/** Menambah/mengurangi hari kalender pada tanggal YYYY-MM-DD. */
export function geserHari(ymd: string, delta: number): string {
  const d = ymdKeDate(ymd);
  d.setUTCDate(d.getUTCDate() + delta);
  return dateKeYmd(d);
}

/** Mengembalikan semua tanggal YYYY-MM-DD dalam rentang inklusif [mulai..selesai]. */
export function rentangTanggal(mulai: string, selesai: string): string[] {
  const hasil: string[] = [];
  let cur = mulai;
  let guard = 0;
  while (cur <= selesai && guard++ < 400) {
    hasil.push(cur);
    cur = geserHari(cur, 1);
  }
  return hasil;
}

/** Mengubah tanggal YYYY-MM-DD + jam HH:MM WITA menjadi Date (UTC absolut). */
export function witaKeInstant(ymd: string, jam = "23:59", detik = "59"): Date {
  return new Date(`${ymd}T${jam}:${detik}+08:00`);
}

/** Rentang [awal, akhir] YYYY-MM-DD untuk bulan "YYYY-MM". */
export function rentangBulan(ym: string): { awal: string; akhir: string } {
  const [y, m] = ym.split("-").map(Number);
  const awal = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-01`;
  const akhirDate = new Date(Date.UTC(y, m, 0)); // hari terakhir bulan m
  return { awal, akhir: dateKeYmd(akhirDate) };
}

export function bulanIniWita(sekarang = new Date()): string {
  return tanggalWita(sekarang).slice(0, 7);
}

export function formatTanggalLengkap(ymd: string): string {
  return witaKeInstant(ymd, "12:00", "00").toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Makassar",
  });
}

export function formatTanggalSingkat(ymd: string): string {
  return witaKeInstant(ymd, "12:00", "00").toLocaleDateString("id-ID", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Makassar",
  });
}

export function jamTumpangTindih(aMulai: string, aSelesai: string, bMulai: string, bSelesai: string): boolean {
  return aMulai < bSelesai && aSelesai > bMulai;
}
