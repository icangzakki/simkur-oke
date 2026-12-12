import type {
  JenisHariKalender,
  KategoriBerhalangan,
  KategoriKendalaKbm,
  StatusJamBerhalangan,
  StatusJurnal,
  StatusPenugasanPengganti,
} from "@prisma/client";

export const LABEL_JENIS_HARI: Record<JenisHariKalender, string> = {
  EFEKTIF: "Hari Efektif",
  LIBUR: "Hari Libur",
  TANPA_KBM: "Tanpa KBM (Ujian/Kegiatan)",
};

export const WARNA_JENIS_HARI: Record<JenisHariKalender, string> = {
  EFEKTIF: "bg-emerald-100 text-emerald-800",
  LIBUR: "bg-rose-100 text-rose-800",
  TANPA_KBM: "bg-amber-100 text-amber-800",
};

export const LABEL_STATUS_JURNAL: Record<StatusJurnal, string> = {
  DRAF: "Draf",
  TERKIRIM: "Terkirim",
};

export const LABEL_KATEGORI_KENDALA: Record<KategoriKendalaKbm, string> = {
  KEGIATAN_SEKOLAH: "Kegiatan Sekolah / Rapat",
  KENDALA_SARPRAS: "Kendala Sarana / Listrik / Lab",
  GURU_BERHALANGAN: "Guru Berhalangan",
  CUACA_DARURAT: "Cuaca / Keadaan Darurat",
  LAINNYA: "Lainnya",
};

export const LABEL_KATEGORI_BERHALANGAN: Record<KategoriBerhalangan, string> = {
  SAKIT: "Sakit",
  IZIN: "Izin",
  DINAS: "Dinas Luar / Tugas",
  LAINNYA: "Lainnya",
};

export const LABEL_STATUS_JAM: Record<StatusJamBerhalangan, string> = {
  DILAPORKAN: "Dilaporkan",
  MENUNGGU_PENGGANTI: "Menunggu Pengganti",
  PENGGANTI_DITETAPKAN: "Pengganti Ditetapkan",
  PENGGANTI_KONFIRMASI: "Pengganti Konfirmasi",
  TERLAKSANA: "Terlaksana",
  TANPA_PENGGANTI: "Tanpa Pengganti (Tugas Mandiri)",
  DIBATALKAN: "Dibatalkan",
};

export const WARNA_STATUS_JAM: Record<StatusJamBerhalangan, string> = {
  DILAPORKAN: "bg-slate-100 text-slate-700",
  MENUNGGU_PENGGANTI: "bg-rose-100 text-rose-800",
  PENGGANTI_DITETAPKAN: "bg-amber-100 text-amber-800",
  PENGGANTI_KONFIRMASI: "bg-blue-100 text-blue-800",
  TERLAKSANA: "bg-emerald-100 text-emerald-800",
  TANPA_PENGGANTI: "bg-violet-100 text-violet-800",
  DIBATALKAN: "bg-slate-200 text-slate-500",
};

export const LABEL_STATUS_PENUGASAN: Record<StatusPenugasanPengganti, string> = {
  MENUNGGU_KONFIRMASI: "Menunggu Konfirmasi",
  DIKONFIRMASI: "Dikonfirmasi",
  DITOLAK: "Ditolak",
  DIBATALKAN: "Dibatalkan",
};
