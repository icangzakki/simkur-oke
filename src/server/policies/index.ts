import type { KodePeran } from "@prisma/client";

type Pelaku = { peran: KodePeran[]; jurusanKajur: number[] };

export const punyaPeran = (p: Pelaku, ...kode: KodePeran[]) =>
  kode.some((k) => p.peran.includes(k));

/** Admin hanya boleh mengelola akun dan data master. Tidak pernah melihat isi dokumen. */
export const bolehKelolaMaster = (p: Pelaku) => punyaPeran(p, "ADMIN");

export const bolehLihatSemuaJurusan = (p: Pelaku) =>
  punyaPeran(p, "KEPSEK", "WAKA_KURIKULUM");

export const bolehLihatJurusan = (p: Pelaku, jurusanId: number) =>
  bolehLihatSemuaJurusan(p) || (punyaPeran(p, "KAJUR") && p.jurusanKajur.includes(jurusanId));

export const bolehTetapkanDokumenWajib = (p: Pelaku) => punyaPeran(p, "WAKA_KURIKULUM");

/** Peran yang memiliki menu/akses isi dokumen. ADMIN sengaja tidak termasuk. */
export const bolehAksesIsiDokumen = (p: Pelaku) =>
  punyaPeran(p, "KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU");
