import type { FormatLaporan, KodePeran, OrientasiKertas } from "@prisma/client";
import type ExcelJS from "exceljs";
import type { KonteksPengguna } from "@/server/session";
import type { KonteksCetak } from "./template-html";

export type ModulLaporan = "PERANGKAT_AJAR" | "SUPERVISI" | "JURNAL" | "PIMPINAN";

export const LABEL_MODUL: Record<ModulLaporan, string> = {
  PERANGKAT_AJAR: "A. Perangkat Ajar",
  SUPERVISI: "B. Supervisi Pembelajaran",
  JURNAL: "C. Jurnal & Guru Pengganti",
  PIMPINAN: "D. Ringkasan Pimpinan",
};

export type FilterUmum = {
  semesterId?: number | null;
  bulan?: string | null; // YYYY-MM (WITA)
  jurusanId?: number | null;
  guruId?: string | null;
  supervisiId?: number | null;
};

export type HasilAmbilData<TData = unknown> = {
  judul: string;
  subjudul: string;
  data: TData;
  /** Digunakan untuk mengelompokkan revisi dokumen terbit yang sama. */
  grupKunci: string;
  /** Cakupan akses dokumen terbit di route unduhan. */
  cakupanJurusanId: number | null;
  cakupanGuruId: string | null;
  memuatUraianSensitif: boolean;
  tahunAjaranId?: number;
};

export type DefinisiLaporan<TData = unknown> = {
  kode: string;
  nomorUrutKatalog: number;
  modul: ModulLaporan;
  nama: string;
  deskripsi: string;
  orientasiDefault: OrientasiKertas;
  formatDidukung: FormatLaporan[];
  /** ADMIN tidak pernah dimasukkan ke daftar ini. */
  peranDiizinkan: KodePeran[];
  bisaTerbit: boolean;
  parameterAktif: ("semester" | "bulan" | "jurusan" | "guru" | "supervisi")[];
  ambilData: (pengguna: KonteksPengguna, filter: FilterUmum) => Promise<HasilAmbilData<TData>>;
  renderHtml: (hasil: HasilAmbilData<TData>, konteks: KonteksCetak) => string;
  isiWorkbook?: (wb: ExcelJS.Workbook, hasil: HasilAmbilData<TData>, konteks: KonteksCetak) => void;
};

/**
 * Mengunci filter jurusan & guru sesuai peran pengguna di server.
 * Melempar Error ramah bila pengguna mencoba melampaui hak aksesnya (mis. Guru meminta guruId lain, Kajur meminta jurusan lain).
 */
export function kunciCakupanFilter(pengguna: KonteksPengguna, filter: FilterUmum): {
  modeCakupan: "SEKOLAH" | "JURUSAN" | "GURU";
  jurusanIds: number[] | undefined;
  guruId: string | undefined;
} {
  if (pengguna.peran.every((r) => r === "ADMIN")) {
    throw new Error("Admin tidak memiliki akses untuk membuat laporan kurikulum.");
  }

  if (pengguna.peran.includes("WAKA_KURIKULUM") || pengguna.peran.includes("KEPSEK")) {
    return {
      modeCakupan: "SEKOLAH",
      jurusanIds: filter.jurusanId ? [filter.jurusanId] : undefined,
      guruId: filter.guruId || undefined,
    };
  }

  if (pengguna.peran.includes("KAJUR")) {
    if (pengguna.jurusanKajur.length === 0) {
      throw new Error("Akun Kajur belum dikaitkan ke jurusan.");
    }
    if (filter.jurusanId && !pengguna.jurusanKajur.includes(filter.jurusanId)) {
      throw new Error("Anda hanya dapat membuat laporan untuk jurusan Anda sendiri.");
    }
    return {
      modeCakupan: "JURUSAN",
      jurusanIds: filter.jurusanId ? [filter.jurusanId] : pengguna.jurusanKajur,
      guruId: filter.guruId || undefined,
    };
  }

  // Peran GURU: selalu terkunci ke dirinya sendiri
  if (filter.guruId && filter.guruId !== pengguna.id) {
    throw new Error("Guru hanya dapat membuat laporan untuk data dirinya sendiri.");
  }
  if (filter.jurusanId) {
    throw new Error("Guru tidak dapat membuat laporan lintas jurusan.");
  }
  return {
    modeCakupan: "GURU",
    jurusanIds: undefined,
    guruId: pengguna.id,
  };
}
