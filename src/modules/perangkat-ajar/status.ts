import type { StatusKewajiban } from "@prisma/client";

export const LABEL_STATUS: Record<StatusKewajiban, string> = {
  BELUM: "Belum",
  DIAJUKAN: "Diajukan",
  TELAAH_KAJUR: "Telaah Kajur",
  VERIFIKASI_WAKA: "Verifikasi Waka",
  MENUNGGU_PENGESAHAN: "Menunggu Pengesahan",
  DISAHKAN: "Disahkan",
  REVISI: "Revisi",
};

export const WARNA_STATUS: Record<StatusKewajiban, string> = {
  BELUM: "bg-slate-100 text-slate-700",
  DIAJUKAN: "bg-blue-100 text-blue-800",
  TELAAH_KAJUR: "bg-amber-100 text-amber-800",
  VERIFIKASI_WAKA: "bg-orange-100 text-orange-800",
  MENUNGGU_PENGESAHAN: "bg-violet-100 text-violet-800",
  DISAHKAN: "bg-emerald-100 text-emerald-800",
  REVISI: "bg-rose-100 text-rose-800",
};

/** Status yang masih menunggu tindakan guru. */
export const STATUS_DI_GURU: StatusKewajiban[] = ["BELUM", "REVISI"];

export const adaTerlambat = (status: StatusKewajiban, tenggat: Date, sekarang = new Date()) =>
  STATUS_DI_GURU.includes(status) && tenggat < sekarang;
