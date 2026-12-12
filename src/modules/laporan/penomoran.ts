import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";

const ROMAWI = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const NAMA_BULAN = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function bulanRomawi(bulan1Sampai12: number): string {
  return ROMAWI[bulan1Sampai12] ?? String(bulan1Sampai12);
}

/** Format surat resmi Indonesia pada zona WITA: "Banjarmasin, 12 Desember 2026". */
export function formatTanggalSuratWita(kota: string, sekarang = new Date()): string {
  const wita = new Date(sekarang.getTime() + 8 * 3600_000);
  const hari = wita.getUTCDate();
  const bulan = NAMA_BULAN[wita.getUTCMonth() + 1];
  const tahun = wita.getUTCFullYear();
  return `${kota}, ${hari} ${bulan} ${tahun}`;
}

export function formatWaktuCetakWita(sekarang = new Date()): string {
  return sekarang.toLocaleString("id-ID", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    timeZone: "Asia/Makassar",
  }) + " WITA";
}

export function formatNomorDariPola(
  pola: string,
  params: { urut: number; kode: string; kodeSekolah: string; bulan: number; tahun: number },
): string {
  return pola
    .replace(/\{urut:(\d+)\}/g, (_, pad) => String(params.urut).padStart(Number(pad), "0"))
    .replace(/\{urut\}/g, String(params.urut))
    .replace(/\{kode\}/g, params.kode)
    .replace(/\{kode_sekolah\}/g, params.kodeSekolah)
    .replace(/\{bulan_romawi\}/g, bulanRomawi(params.bulan))
    .replace(/\{bulan\}/g, String(params.bulan).padStart(2, "0"))
    .replace(/\{tahun\}/g, String(params.tahun));
}

/**
 * Mengambil nomor urut dokumen secara atomik di dalam transaksi PostgreSQL (bebas duplikat / race condition).
 */
export async function ambilNomorDokumenResmi(
  tx: Prisma.TransactionClient,
  params: { kodeLaporan: string; kodeSekolah: string; polaNomor: string; resetNomor: string; sekarang?: Date },
): Promise<string> {
  const sekarang = params.sekarang ?? new Date();
  const wita = new Date(sekarang.getTime() + 8 * 3600_000);
  const tahun = wita.getUTCFullYear();
  const bulanAktual = wita.getUTCMonth() + 1;
  const bulanKunci = params.resetNomor === "BULAN" ? bulanAktual : 0;

  const rows = await tx.$queryRaw<{ nomor_terakhir: number }[]>`
    INSERT INTO "laporan_penomoran" ("kode_laporan", "tahun", "bulan", "nomor_terakhir")
    VALUES (${params.kodeLaporan}, ${tahun}, ${bulanKunci}, 1)
    ON CONFLICT ("kode_laporan", "tahun", "bulan")
    DO UPDATE SET "nomor_terakhir" = "laporan_penomoran"."nomor_terakhir" + 1
    RETURNING "nomor_terakhir"
  `;
  const urut = rows[0]?.nomor_terakhir ?? 1;

  return formatNomorDariPola(params.polaNomor, {
    urut,
    kode: params.kodeLaporan,
    kodeSekolah: params.kodeSekolah,
    bulan: bulanAktual,
    tahun,
  });
}

export async function pratinjauNomorBerikutnya(
  kodeLaporan: string,
  kodeSekolah: string,
  polaNomor: string,
  resetNomor: string,
) {
  const wita = new Date(Date.now() + 8 * 3600_000);
  const tahun = wita.getUTCFullYear();
  const bulanAktual = wita.getUTCMonth() + 1;
  const bulanKunci = resetNomor === "BULAN" ? bulanAktual : 0;
  const ada = await db.laporanPenomoran.findUnique({
    where: { kodeLaporan_tahun_bulan: { kodeLaporan, tahun, bulan: bulanKunci } },
  });
  return formatNomorDariPola(polaNomor, {
    urut: (ada?.nomorTerakhir ?? 0) + 1,
    kode: kodeLaporan,
    kodeSekolah,
    bulan: bulanAktual,
    tahun,
  });
}
