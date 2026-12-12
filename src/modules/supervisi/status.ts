import type { StatusInstrumen, StatusRtl, StatusSupervisi } from "@prisma/client";

export const LABEL_STATUS_SUPERVISI: Record<StatusSupervisi, string> = {
  DIJADWALKAN: "Terjadwal",
  DRAF: "Draf Penilaian",
  TERKUNCI: "Terkunci / Selesai",
  DIBATALKAN: "Dibatalkan",
};

export const WARNA_STATUS_SUPERVISI: Record<StatusSupervisi, string> = {
  DIJADWALKAN: "bg-blue-100 text-blue-800",
  DRAF: "bg-amber-100 text-amber-800",
  TERKUNCI: "bg-emerald-100 text-emerald-800",
  DIBATALKAN: "bg-slate-200 text-slate-600",
};

export const LABEL_STATUS_RTL: Record<StatusRtl, string> = {
  DIRENCANAKAN: "Direncanakan",
  BERJALAN: "Berjalan",
  SELESAI: "Menunggu Verifikasi",
  TERVERIFIKASI: "Terverifikasi",
};

export const WARNA_STATUS_RTL: Record<StatusRtl, string> = {
  DIRENCANAKAN: "bg-slate-100 text-slate-700",
  BERJALAN: "bg-blue-100 text-blue-800",
  SELESAI: "bg-amber-100 text-amber-800",
  TERVERIFIKASI: "bg-emerald-100 text-emerald-800",
};

export const LABEL_STATUS_INSTRUMEN: Record<StatusInstrumen, string> = {
  DRAF: "Draf",
  TERBIT: "Terbit",
  ARSIP: "Arsip",
};

export const WARNA_STATUS_INSTRUMEN: Record<StatusInstrumen, string> = {
  DRAF: "bg-amber-100 text-amber-800",
  TERBIT: "bg-emerald-100 text-emerald-800",
  ARSIP: "bg-slate-200 text-slate-600",
};

export const rtlTerlambat = (status: StatusRtl, tenggat: Date, sekarang = new Date()) => {
  if (status === "SELESAI" || status === "TERVERIFIKASI") return false;
  // Bandingkan tanggal WITA (UTC+8)
  const hariIni = new Date(sekarang.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
  const batas = tenggat.toISOString().slice(0, 10);
  return batas < hariIni;
};

export const fmtWita = (d: Date) =>
  d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" });

export const fmtTanggalWita = (d: Date) =>
  d.toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Makassar" });

export const fmtJamWita = (d: Date) =>
  d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Makassar" });
