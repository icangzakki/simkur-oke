import type { FormatLaporan, KodePeran, ModeLaporan, Prisma } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { hapusBerkas, simpanFileLaporan } from "@/server/storage";
import { renderWorkbookKeBuffer } from "./excel";
import { renderHtmlKePdf } from "./pdf";
import { bacaPengaturanDokumen, muatGambarPengaturan } from "./pengaturan";
import { ambilNomorDokumenResmi, formatTanggalSuratWita, formatWaktuCetakWita } from "./penomoran";
import { cariLaporan, peranUtamaUntukLaporan } from "./registry";
import type { KonteksCetak } from "./template-html";
import type { DefinisiLaporan, FilterUmum, HasilAmbilData } from "./tipe";

const MASA_BERLAKU_DRAF_MS = 24 * 3600_000;
const BATAS_STUCK_PEKERJAAN_MS = 5 * 60_000;

/**
 * Menyaring pesan galat internal (path server, MODULE_NOT_FOUND, Prisma, dll.)
 * agar tidak pernah membocorkan detail teknis ke layar pengguna.
 */
function sanitasiGalatPekerjaan(err: unknown): string {
  const mentah = err instanceof Error ? err.message : "";
  if (!mentah) return "Terjadi kesalahan saat memproses dokumen. Silakan coba lagi.";
  const bocorTeknis = /\/Users\/|\/app\/|\/home\/|node_modules|Cannot find module|ENOENT|EACCES|Prisma|SELECT |INSERT |UPDATE |stack/i.test(mentah);
  if (bocorTeknis) {
    return "Gagal memproses dokumen di server. Silakan coba ulang beberapa saat lagi atau hubungi administrator.";
  }
  return mentah.slice(0, 220);
}

function slugNamaBerkas(kode: string, ext: string, nomor?: string | null) {
  const dasar = (nomor ? `${kode}-${nomor}` : `${kode}-${new Date().toISOString().slice(0, 10)}`)
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `${dasar}.${ext}`;
}

export function validasiAksesLaporan(pengguna: KonteksPengguna, kodeLaporan: string): { def: DefinisiLaporan; peran: KodePeran } {
  if (pengguna.peran.every((r) => r === "ADMIN")) {
    throw new Error("Admin tidak diizinkan mengakses atau membuat laporan kurikulum.");
  }
  const def = cariLaporan(kodeLaporan);
  if (!def) throw new Error("Jenis laporan tidak dikenal.");
  const peran = peranUtamaUntukLaporan(pengguna, def);
  if (!peran) throw new Error("Peran Anda tidak memiliki akses untuk laporan ini.");
  return { def, peran };
}

async function bangunKonteks(opsi: {
  tahunAjaranId?: number;
  mode: ModeLaporan;
  nomorResmi: string | null;
  versiRevisi?: number;
  orientasi: DefinisiLaporan["orientasiDefault"];
  pembuatPeran: KodePeran;
  jurusanId: number | null;
  sekarang?: Date;
}): Promise<KonteksCetak> {
  const pengaturan = await bacaPengaturanDokumen(opsi.tahunAjaranId);
  const { logoDataUri, kopGambarDataUri } = await muatGambarPengaturan(pengaturan);
  const sekarang = opsi.sekarang ?? new Date();
  return {
    pengaturan,
    logoDataUri,
    kopGambarDataUri,
    mode: opsi.mode,
    nomorResmi: opsi.nomorResmi,
    versiRevisi: opsi.versiRevisi,
    orientasi: opsi.orientasi,
    tanggalSurat: formatTanggalSuratWita(pengaturan.kotaTempat, sekarang),
    waktuCetak: formatWaktuCetakWita(sekarang),
    pembuatPeran: opsi.pembuatPeran,
    jurusanId: opsi.jurusanId,
  };
}

/**
 * Menghasilkan HTML pratinjau on-demand (mode DRAF) serta mencatat jejak audit PRATINJAU.
 */
export async function pratinjauHtmlLaporan(
  pengguna: KonteksPengguna,
  kodeLaporan: string,
  filter: FilterUmum,
  ip?: string | null,
): Promise<{ html: string; judul: string; subjudul: string }> {
  const { def, peran } = validasiAksesLaporan(pengguna, kodeLaporan);
  const hasil = await def.ambilData(pengguna, filter);
  const konteks = await bangunKonteks({
    tahunAjaranId: hasil.tahunAjaranId,
    mode: "DRAF",
    nomorResmi: null,
    orientasi: def.orientasiDefault,
    pembuatPeran: peran,
    jurusanId: hasil.cakupanJurusanId,
  });
  const html = def.renderHtml(hasil, konteks);

  await db.laporanLog.create({
    data: {
      aksi: "PRATINJAU",
      kodeLaporan: def.kode,
      format: "HTML",
      parameter: filter as unknown as Prisma.InputJsonValue,
      aktorId: pengguna.id,
      peranAktor: peran,
      ip: ip ?? null,
    },
  });

  return { html, judul: hasil.judul, subjudul: hasil.subjudul };
}

/**
 * Membersihkan berkas sementara DRAF yang sudah kedaluwarsa dan menandai pekerjaan macet (>5 menit) sebagai GAGAL.
 */
export async function bersihkanDrafKedaluwarsa() {
  try {
    const sekarang = new Date();
    const batasMacet = new Date(sekarang.getTime() - BATAS_STUCK_PEKERJAAN_MS);

    await db.laporanPekerjaan.updateMany({
      where: { status: { in: ["MENUNGGU", "DIPROSES"] }, dibuatAt: { lt: batasMacet } },
      data: {
        status: "GAGAL",
        galat: "Proses pembuatan dokumen terhenti karena melewati batas waktu atau server dimulai ulang. Silakan buat ulang.",
        selesaiAt: sekarang,
      },
    });

    const expired = await db.laporanPekerjaan.findMany({
      where: { mode: "DRAF", kunciBerkas: { not: null }, kedaluwarsaAt: { lt: sekarang } },
      select: { id: true, kunciBerkas: true },
      take: 25,
    });
    for (const e of expired) {
      if (e.kunciBerkas) {
        await hapusBerkas(e.kunciBerkas).catch(() => {});
      }
      await db.laporanPekerjaan.update({ where: { id: e.id }, data: { kunciBerkas: null } }).catch(() => {});
    }
  } catch {
    // Abaikan kegagalan bersih-bersih agar tidak mengganggu pembuatan laporan utama
  }
}

/**
 * Membuat pekerjaan pembuatan laporan (DRAF PDF/XLSX atau TERBIT PDF resmi).
 * Validasi hak akses dan data dijalankan langsung di server sebelum pekerjaan dimasukkan ke antrean latar belakang.
 */
export async function buatPekerjaanLaporan(
  pengguna: KonteksPengguna,
  input: {
    kodeLaporan: string;
    format: FormatLaporan;
    mode: ModeLaporan;
    parameter: FilterUmum;
    ip?: string | null;
    /** Set true pada pengujian otomatis agar langsung menunggu hasil. */
    sinkron?: boolean;
  },
): Promise<{ pekerjaanId: string; status: string; laporanTerbitId?: string | null; galat?: string | null }> {
  const { def, peran } = validasiAksesLaporan(pengguna, input.kodeLaporan);

  if (!def.formatDidukung.includes(input.format)) {
    throw new Error(`Format ${input.format} tidak didukung untuk laporan ${def.nama}.`);
  }
  if (input.mode === "TERBIT") {
    if (!pengguna.peran.includes("WAKA_KURIKULUM")) {
      throw new Error("Hanya Waka Kurikulum yang berwenang menerbitkan dokumen resmi.");
    }
    if (!def.bisaTerbit) throw new Error("Jenis laporan ini tidak mendukung penerbitan resmi.");
    if (input.format !== "PDF") throw new Error("Dokumen yang diterbitkan resmi harus berformat PDF.");
  }

  // Validasi awal & ambil data secara sinkron dengan hak akses pengguna sehingga error izin langsung ditolak (HTTP 400/403)
  const hasil = await def.ambilData(pengguna, input.parameter);

  const pekerjaan = await db.laporanPekerjaan.create({
    data: {
      kodeLaporan: def.kode,
      format: input.format,
      mode: input.mode,
      parameter: input.parameter as unknown as Prisma.InputJsonValue,
      status: "MENUNGGU",
      dibuatOleh: pengguna.id,
      peranPembuat: peran,
      kedaluwarsaAt: input.mode === "DRAF" ? new Date(Date.now() + MASA_BERLAKU_DRAF_MS) : null,
    },
  });

  await db.laporanLog.create({
    data: {
      aksi: input.mode === "TERBIT" ? "TERBITKAN" : "BUAT_DRAF",
      kodeLaporan: def.kode,
      format: input.format,
      parameter: input.parameter as unknown as Prisma.InputJsonValue,
      pekerjaanId: pekerjaan.id,
      aktorId: pengguna.id,
      peranAktor: peran,
      ip: input.ip ?? null,
    },
  });

  const jalankan = prosesPekerjaan(pekerjaan.id, def, hasil, pengguna, peran, input.format, input.mode, input.parameter);

  if (input.sinkron) {
    await jalankan;
    const akhir = await db.laporanPekerjaan.findUniqueOrThrow({ where: { id: pekerjaan.id } });
    return {
      pekerjaanId: akhir.id,
      status: akhir.status,
      laporanTerbitId: akhir.laporanTerbitId,
      galat: akhir.galat,
    };
  }

  void jalankan.finally(() => bersihkanDrafKedaluwarsa());
  return { pekerjaanId: pekerjaan.id, status: "MENUNGGU" };
}

async function prosesPekerjaan(
  pekerjaanId: string,
  def: DefinisiLaporan,
  hasil: HasilAmbilData,
  pengguna: KonteksPengguna,
  peran: KodePeran,
  format: FormatLaporan,
  mode: ModeLaporan,
  parameter: FilterUmum,
) {
  await db.laporanPekerjaan.update({
    where: { id: pekerjaanId },
    data: { status: "DIPROSES", mulaiAt: new Date() },
  });

  try {
    if (mode === "TERBIT") {
      // 1. Alokasi nomor resmi & versi revisi secara atomik di PostgreSQL (bebas duplikat)
      const pengaturan = await bacaPengaturanDokumen(hasil.tahunAjaranId);
      const sekarang = new Date();

      const alokasi = await db.$transaction(async (tx) => {
        const nomorResmi = await ambilNomorDokumenResmi(tx, {
          kodeLaporan: def.kode,
          kodeSekolah: pengaturan.kodeSekolah,
          polaNomor: pengaturan.polaNomor,
          resetNomor: pengaturan.resetNomor,
          sekarang,
        });
        const terakhir = await tx.laporanTerbit.findFirst({
          where: { grupKunci: hasil.grupKunci },
          orderBy: { versiRevisi: "desc" },
          select: { id: true, versiRevisi: true },
        });
        return { nomorResmi, versiRevisi: (terakhir?.versiRevisi ?? 0) + 1 };
      });

      const konteks = await bangunKonteks({
        tahunAjaranId: hasil.tahunAjaranId,
        mode: "TERBIT",
        nomorResmi: alokasi.nomorResmi,
        versiRevisi: alokasi.versiRevisi,
        orientasi: def.orientasiDefault,
        pembuatPeran: peran,
        jurusanId: hasil.cakupanJurusanId,
        sekarang,
      });

      const html = def.renderHtml(hasil, konteks);
      const pdfBuf = await renderHtmlKePdf({
        html,
        judulFooter: `${hasil.judul} · No. ${alokasi.nomorResmi}`,
        waktuCetak: konteks.waktuCetak,
        ukuranKertas: konteks.pengaturan.ukuranKertas,
        orientasi: def.orientasiDefault,
        marginMm: konteks.pengaturan.marginMm,
      });

      const tersimpan = await simpanFileLaporan("laporan-terbit", pdfBuf, "pdf");
      const namaBerkas = slugNamaBerkas(def.kode, "pdf", alokasi.nomorResmi);

      const terbit = await db.$transaction(async (tx) => {
        // Kunci transaksi berdasarkan grupKunci agar penerbitan serentak pada grup sama tidak bentrok versiRevisi
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${hasil.grupKunci}))`;
        const terakhirTerkini = await tx.laporanTerbit.findFirst({
          where: { grupKunci: hasil.grupKunci },
          orderBy: { versiRevisi: "desc" },
          select: { versiRevisi: true },
        });
        const versiFinal = Math.max(alokasi.versiRevisi, (terakhirTerkini?.versiRevisi ?? 0) + 1);

        const baru = await tx.laporanTerbit.create({
          data: {
            kodeLaporan: def.kode,
            grupKunci: hasil.grupKunci,
            versiRevisi: versiFinal,
            nomorResmi: alokasi.nomorResmi,
            judul: hasil.judul,
            parameter: parameter as unknown as Prisma.InputJsonValue,
            dataSnapshot: hasil.data as unknown as Prisma.InputJsonValue,
            pengaturanSnapshot: konteks.pengaturan as unknown as Prisma.InputJsonValue,
            status: "AKTIF",
            kunciPdf: tersimpan.kunci,
            namaBerkas,
            ukuranByte: tersimpan.ukuranByte,
            sha256: tersimpan.sha256,
            cakupanJurusanId: hasil.cakupanJurusanId,
            cakupanGuruId: hasil.cakupanGuruId,
            memuatUraianSensitif: hasil.memuatUraianSensitif,
            diterbitkanOleh: pengguna.id,
          },
        });
        // Tandai versi aktif sebelumnya pada grupKunci yang sama sebagai DIGANTIKAN (diizinkan oleh trigger DB)
        await tx.laporanTerbit.updateMany({
          where: { grupKunci: hasil.grupKunci, status: "AKTIF", id: { not: baru.id } },
          data: { status: "DIGANTIKAN", digantikanOleh: baru.id },
        });
        return baru;
      });

      await db.laporanPekerjaan.update({
        where: { id: pekerjaanId },
        data: {
          status: "SIAP",
          kunciBerkas: tersimpan.kunci,
          namaBerkas,
          mime: "application/pdf",
          ukuranByte: tersimpan.ukuranByte,
          sha256: tersimpan.sha256,
          laporanTerbitId: terbit.id,
          selesaiAt: new Date(),
        },
      });
      return;
    }

    // Mode DRAF (PDF atau XLSX)
    const konteks = await bangunKonteks({
      tahunAjaranId: hasil.tahunAjaranId,
      mode: "DRAF",
      nomorResmi: null,
      orientasi: def.orientasiDefault,
      pembuatPeran: peran,
      jurusanId: hasil.cakupanJurusanId,
    });

    let buf: Buffer;
    let ext: string;
    let mime: string;

    if (format === "PDF") {
      const html = def.renderHtml(hasil, konteks);
      buf = await renderHtmlKePdf({
        html,
        judulFooter: `${hasil.judul} (DRAF)`,
        waktuCetak: konteks.waktuCetak,
        ukuranKertas: konteks.pengaturan.ukuranKertas,
        orientasi: def.orientasiDefault,
        marginMm: konteks.pengaturan.marginMm,
      });
      ext = "pdf";
      mime = "application/pdf";
    } else {
      if (!def.isiWorkbook) throw new Error("Laporan ini tidak mendukung ekspor Excel.");
      const isi = def.isiWorkbook;
      buf = await renderWorkbookKeBuffer((wb) => isi(wb, hasil, konteks));
      ext = "xlsx";
      mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    }

    const tersimpan = await simpanFileLaporan("laporan-tmp", buf, ext);
    const namaBerkas = slugNamaBerkas(def.kode, ext);
    await db.laporanPekerjaan.update({
      where: { id: pekerjaanId },
      data: {
        status: "SIAP",
        kunciBerkas: tersimpan.kunci,
        namaBerkas,
        mime,
        ukuranByte: tersimpan.ukuranByte,
        sha256: tersimpan.sha256,
        selesaiAt: new Date(),
      },
    });
  } catch (err) {
    const pesan = sanitasiGalatPekerjaan(err);
    console.error("Gagal memproses pekerjaan laporan", pekerjaanId, err);
    await db.laporanPekerjaan.update({
      where: { id: pekerjaanId },
      data: { status: "GAGAL", galat: pesan, selesaiAt: new Date() },
    });
  }
}

/**
 * Filter Prisma `where` di sisi DB untuk daftar `laporan_terbit` sesuai peran agar tetap cepat meski arsip ribuan baris.
 */
export function filterWhereLaporanTerbit(pengguna: Pick<KonteksPengguna, "id" | "peran" | "jurusanKajur">): Prisma.LaporanTerbitWhereInput | null {
  if (pengguna.peran.every((r) => r === "ADMIN")) return null;
  if (pengguna.peran.includes("WAKA_KURIKULUM") || pengguna.peran.includes("KEPSEK")) return {};

  const syarat: Prisma.LaporanTerbitWhereInput[] = [];
  if (pengguna.peran.includes("KAJUR") && pengguna.jurusanKajur.length > 0) {
    syarat.push({ cakupanJurusanId: { in: pengguna.jurusanKajur }, memuatUraianSensitif: false });
  }
  if (pengguna.peran.includes("GURU")) {
    syarat.push({ cakupanGuruId: pengguna.id });
  }
  return syarat.length > 0 ? { OR: syarat } : null;
}

/**
 * Penegakan hak akses unduhan dokumen TERBIT di server.
 */
export function bolehUnduhLaporanTerbit(
  pengguna: Pick<KonteksPengguna, "id" | "peran" | "jurusanKajur">,
  dok: {
    kodeLaporan: string;
    cakupanJurusanId: number | null;
    cakupanGuruId: string | null;
    memuatUraianSensitif: boolean;
  },
): boolean {
  if (pengguna.peran.every((r) => r === "ADMIN")) return false;
  const def = cariLaporan(dok.kodeLaporan);
  if (!def) return false;
  if (!def.peranDiizinkan.some((p) => pengguna.peran.includes(p))) return false;

  if (pengguna.peran.includes("WAKA_KURIKULUM") || pengguna.peran.includes("KEPSEK")) return true;

  if (pengguna.peran.includes("KAJUR")) {
    if (dok.memuatUraianSensitif) return false;
    if (dok.cakupanJurusanId !== null && pengguna.jurusanKajur.includes(dok.cakupanJurusanId)) return true;
  }

  if (pengguna.peran.includes("GURU")) {
    if (dok.cakupanGuruId !== null && dok.cakupanGuruId === pengguna.id) return true;
  }

  return false;
}

export async function catatLogUnduh(params: {
  aksi: "UNDUH_DRAF" | "UNDUH_TERBIT";
  kodeLaporan: string;
  format: string;
  pekerjaanId?: string;
  laporanTerbitId?: string;
  pengguna: KonteksPengguna;
  ip?: string | null;
}) {
  const peran =
    (["WAKA_KURIKULUM", "KEPSEK", "KAJUR", "GURU"] as KodePeran[]).find((p) => params.pengguna.peran.includes(p)) ?? "GURU";
  await db.laporanLog.create({
    data: {
      aksi: params.aksi,
      kodeLaporan: params.kodeLaporan,
      format: params.format,
      pekerjaanId: params.pekerjaanId ?? null,
      laporanTerbitId: params.laporanTerbitId ?? null,
      aktorId: params.pengguna.id,
      peranAktor: peran,
      ip: params.ip ?? null,
    },
  });
}
