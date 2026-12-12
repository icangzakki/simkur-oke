import type { KodePeran, Prisma, StatusSupervisi } from "@prisma/client";
import type { KonteksPengguna } from "@/server/session";

type Pelaku = Pick<KonteksPengguna, "id" | "peran" | "jurusanKajur">;

/**
 * Cakupan query daftar supervisi per peran.
 * Menjaga kerahasiaan ketat:
 * - Admin: null (tidak pernah melihat data supervisi).
 * - Guru: hanya miliknya sendiri (sebagai subjek).
 * - Kajur: jurusannya + tugas menilai miliknya + miliknya sendiri.
 * - Waka: semua KECUALI draf milik penilai lain (draf hanya dilihat penilai); tetap boleh lihat jadwal/hasil miliknya sendiri.
 * - Kepsek: semua (draf hanya bila Kepsek penilainya).
 */
export function cakupanSupervisi(p: Pelaku): Prisma.SupervisiWhereInput | null {
  const nonAdmin = p.peran.filter((r) => r !== "ADMIN");
  if (nonAdmin.length === 0) return null;

  if (p.peran.includes("KEPSEK")) {
    return { OR: [{ status: { not: "DRAF" } }, { penilaiId: p.id }] };
  }
  if (p.peran.includes("WAKA_KURIKULUM")) {
    return { OR: [{ status: { not: "DRAF" } }, { penilaiId: p.id }] };
  }

  const atau: Prisma.SupervisiWhereInput[] = [];
  // Tugas menilai milik sendiri (termasuk draf)
  atau.push({ penilaiId: p.id });
  // Sebagai subjek: lihat jadwal, hasil terkunci, atau dibatalkan (BUKAN draf yang belum dikunci)
  atau.push({ subjekId: p.id, status: { not: "DRAF" } });
  // Kajur melihat supervisi jurusannya (bukan draf penilai lain)
  if (p.peran.includes("KAJUR") && p.jurusanKajur.length > 0) {
    atau.push({ jurusanId: { in: p.jurusanKajur }, status: { not: "DRAF" } });
  }
  return { OR: atau };
}

export type RingkasSupervisi = {
  id: number;
  subjekId: string;
  penilaiId: string;
  jurusanId: number | null;
  status: StatusSupervisi;
  peranSubjek: KodePeran;
};

export function bolehLihatSupervisi(p: Pelaku, s: RingkasSupervisi): boolean {
  if (p.peran.every((r) => r === "ADMIN")) return false;
  if (p.id === s.penilaiId) return true;
  // Draf yang belum dikunci hanya boleh dilihat oleh penilainya sendiri.
  if (s.status === "DRAF") return false;
  if (p.id === s.subjekId) return true;
  if (p.peran.includes("KEPSEK") || p.peran.includes("WAKA_KURIKULUM")) return true;
  if (p.peran.includes("KAJUR") && s.jurusanId !== null && p.jurusanKajur.includes(s.jurusanId)) return true;
  return false;
}

/** Hanya penilai (yang bukan subjek) saat status DIJADWALKAN atau DRAF. */
export function bolehNilaiSupervisi(p: Pelaku, s: RingkasSupervisi): boolean {
  return p.id === s.penilaiId && p.id !== s.subjekId && (s.status === "DIJADWALKAN" || s.status === "DRAF");
}

/** Waka memberi catatan pada hasil terkunci, KECUALI bila Waka sendiri subjeknya. */
export function bolehBeriCatatanWaka(p: Pelaku, s: RingkasSupervisi): boolean {
  return p.peran.includes("WAKA_KURIKULUM") && p.id !== s.subjekId && s.status === "TERKUNCI";
}

/**
 * Pembukaan kunci:
 * - Default oleh Waka (kecuali bila Waka sendiri subjeknya).
 * - Bila Waka sendiri subjeknya, pembukaan kunci oleh Kepala Sekolah.
 */
export function bolehBukaKunci(p: Pelaku, s: RingkasSupervisi): boolean {
  if (s.status !== "TERKUNCI") return false;
  if (p.id === s.subjekId) return false;
  if (s.peranSubjek === "WAKA_KURIKULUM") return p.peran.includes("KEPSEK");
  return p.peran.includes("WAKA_KURIKULUM");
}

export function peranUtamaUntukLog(p: Pelaku, preferensi?: KodePeran): KodePeran {
  if (preferensi && p.peran.includes(preferensi)) return preferensi;
  for (const r of ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU"] as KodePeran[]) {
    if (p.peran.includes(r)) return r;
  }
  return p.peran[0] ?? "GURU";
}

/**
 * Menegakkan aturan "siapa menilai siapa" di server:
 * - Tidak boleh menilai diri sendiri.
 * - Subjek WAKA_KURIKULUM atau KAJUR (sebagai Kajur): hanya dinilai Kepsek & dijadwalkan Kepsek.
 * - Subjek GURU: dinilai Kajur jurusannya (bukan dirinya sendiri) atau Waka (bila pengaturan aktif)
 *   atau Kajur jurusan lain (khusus untuk Kajur-sebagai-guru yang dijadwalkan Waka).
 */
export function validasiRelasiPenilaian(params: {
  penjadwal: Pelaku;
  subjekId: string;
  peranSubjek: KodePeran;
  peranAktualSubjek: { kode: KodePeran; jurusanId: number | null }[];
  penilaiId: string;
  peranAktualPenilai: { kode: KodePeran; jurusanId: number | null }[];
  jurusanId: number | null;
  wakaBolehMenilaiGuru: boolean;
}): string | null {
  const { penjadwal, subjekId, peranSubjek, peranAktualSubjek, penilaiId, peranAktualPenilai, jurusanId, wakaBolehMenilaiGuru } = params;

  if (penilaiId === subjekId) return "Seseorang tidak boleh menilai dirinya sendiri.";
  if (!peranAktualSubjek.some((x) => x.kode === peranSubjek)) {
    return "Subjek tidak memiliki peran yang dipilih.";
  }

  const penilaiKepsek = peranAktualPenilai.some((x) => x.kode === "KEPSEK");
  const penilaiWaka = peranAktualPenilai.some((x) => x.kode === "WAKA_KURIKULUM");
  const penilaiJurusanKajur = peranAktualPenilai.filter((x) => x.kode === "KAJUR" && x.jurusanId !== null).map((x) => x.jurusanId as number);

  if (peranSubjek === "WAKA_KURIKULUM" || peranSubjek === "KAJUR") {
    if (!penjadwal.peran.includes("KEPSEK")) return "Hanya Kepala Sekolah yang dapat menjadwalkan supervisi Waka atau Kajur.";
    if (!penilaiKepsek) return "Supervisi Waka Kurikulum dan Kajur hanya dapat dinilai oleh Kepala Sekolah.";
    return null;
  }

  if (peranSubjek === "GURU") {
    const penjadwalWaka = penjadwal.peran.includes("WAKA_KURIKULUM");
    const penjadwalKajurJurusan = penjadwal.peran.includes("KAJUR") && jurusanId !== null && penjadwal.jurusanKajur.includes(jurusanId);
    if (!penjadwalWaka && !penjadwalKajurJurusan) {
      return "Anda hanya dapat menjadwalkan supervisi guru pada jurusan Anda sendiri.";
    }
    if (!penjadwalWaka && penilaiId !== penjadwal.id) {
      return "Kajur hanya dapat menugaskan dirinya sendiri sebagai penilai guru jurusannya.";
    }

    const subjekKajurJurusanIni = jurusanId !== null && peranAktualSubjek.some((x) => x.kode === "KAJUR" && x.jurusanId === jurusanId);

    if (penilaiWaka) {
      if (!wakaBolehMenilaiGuru) return "Pengaturan saat ini tidak mengizinkan Waka menilai guru.";
      return null;
    }
    if (jurusanId !== null && penilaiJurusanKajur.includes(jurusanId)) {
      return null;
    }
    // Kajur-sebagai-guru boleh dinilai oleh Kajur jurusan lain (dijadwalkan Waka).
    if (subjekKajurJurusanIni && penjadwalWaka && penilaiJurusanKajur.length > 0) {
      return null;
    }
    return "Penilai guru harus Kajur jurusan terkait atau Waka Kurikulum (jika diizinkan).";
  }

  return "Peran subjek tidak valid untuk supervisi.";
}
