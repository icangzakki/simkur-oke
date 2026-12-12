import type { KodePeran } from "@prisma/client";
import type { NamaIkon } from "@/components/ikon";

export const NAMA_PERAN: Record<KodePeran, string> = {
  KEPSEK: "Kepala Sekolah",
  WAKA_KURIKULUM: "Waka Kurikulum",
  KAJUR: "Kajur",
  GURU: "Guru",
  ADMIN: "Admin",
};

export type ItemMenu = { href: string; label: string; ikon: NamaIkon; peran: KodePeran[] };

/** Menu hanya kenyamanan UI. Penegakan akses tetap di server (wajibPeran / policies). */
export const MENU: ItemMenu[] = [
  { href: "/guru", label: "Beranda Guru", ikon: "beranda", peran: ["GURU"] },
  { href: "/guru/jurnal", label: "Jurnal Hari Ini", ikon: "jurnal", peran: ["GURU"] },
  { href: "/guru/berhalangan", label: "Lapor Berhalangan", ikon: "berhalangan", peran: ["GURU"] },
  { href: "/guru/jurnal/rekap", label: "Rekap Jurnal Saya", ikon: "rekap", peran: ["GURU"] },
  { href: "/guru/supervisi", label: "Supervisi Saya", ikon: "supervisi", peran: ["GURU"] },
  { href: "/kajur", label: "Beranda Kajur", ikon: "beranda", peran: ["KAJUR"] },
  { href: "/kajur/jurnal", label: "Jurnal Jurusan", ikon: "jurnal", peran: ["KAJUR"] },
  { href: "/kajur/supervisi", label: "Supervisi Jurusan", ikon: "supervisi", peran: ["KAJUR"] },
  { href: "/waka", label: "Beranda Waka", ikon: "beranda", peran: ["WAKA_KURIKULUM"] },
  { href: "/hari-ini", label: "Hari Ini & Pengganti", ikon: "piket", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/jurnal", label: "Rekap Jurnal", ikon: "rekap", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/jurnal/jadwal", label: "Jadwal Pelajaran", ikon: "jadwal", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/jurnal/kalender", label: "Kalender Akademik", ikon: "jam", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/jurnal/piket", label: "Jadwal Piket", ikon: "bintang", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/jurnal/pengaturan", label: "Pengaturan Jurnal", ikon: "slider", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/dokumen-wajib", label: "Dokumen Wajib", ikon: "folder", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/supervisi", label: "Supervisi Sekolah", ikon: "supervisi", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/supervisi/instrumen", label: "Instrumen Supervisi", ikon: "dokumen", peran: ["WAKA_KURIKULUM"] },
  { href: "/waka/supervisi/pengaturan", label: "Pengaturan Supervisi", ikon: "pengaturan", peran: ["WAKA_KURIKULUM"] },
  { href: "/kepsek", label: "Beranda Kepsek", ikon: "beranda", peran: ["KEPSEK"] },
  { href: "/kepsek/jurnal", label: "Jurnal & Kehadiran", ikon: "rekap", peran: ["KEPSEK"] },
  { href: "/kepsek/supervisi", label: "Supervisi Kepsek", ikon: "supervisi", peran: ["KEPSEK"] },
  { href: "/supervisi/jadwal", label: "Jadwal Supervisi", ikon: "jadwal", peran: ["WAKA_KURIKULUM", "KAJUR", "KEPSEK"] },
  { href: "/supervisi/tugas", label: "Tugas Menilai", ikon: "centang", peran: ["WAKA_KURIKULUM", "KAJUR", "KEPSEK"] },
  { href: "/laporan", label: "Pusat Laporan", ikon: "dokumen", peran: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"] },
  { href: "/laporan/riwayat", label: "Riwayat & Arsip", ikon: "folder", peran: ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"] },
  { href: "/waka/laporan/pengaturan", label: "Pengaturan Dokumen", ikon: "slider", peran: ["WAKA_KURIKULUM"] },
  { href: "/admin", label: "Beranda Admin", ikon: "beranda", peran: ["ADMIN"] },
  { href: "/admin/pengguna", label: "Akun Pengguna", ikon: "pengguna", peran: ["ADMIN"] },
  { href: "/admin/master/jurusan", label: "Jurusan", ikon: "tas", peran: ["ADMIN"] },
  { href: "/admin/master/tahun-ajaran", label: "Tahun Ajaran & Semester", ikon: "jadwal", peran: ["ADMIN"] },
  { href: "/admin/master/mapel", label: "Mata Pelajaran", ikon: "globe", peran: ["ADMIN"] },
  { href: "/admin/master/rombel", label: "Rombel", ikon: "pesan", peran: ["ADMIN"] },
  { href: "/admin/master/guru", label: "Guru", ikon: "piala", peran: ["ADMIN"] },
  { href: "/admin/master/pengampu", label: "Pengampu", ikon: "tautan", peran: ["ADMIN"] },
  { href: "/admin/impor", label: "Impor CSV", ikon: "impor", peran: ["ADMIN"] },
];
