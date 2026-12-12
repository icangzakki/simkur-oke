import { Prisma, type KategoriBerhalangan } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import {
  bulanIniWita, dateKeYmd, hariIso, jamTumpangTindih, rentangBulan, rentangTanggal,
  tanggalWita, validYmd, ymdKeDate,
} from "@/lib/wita";
import { ambilVersiBerlaku } from "./jadwal";
import { petaStatusHari } from "./kalender";
import { bacaPengaturanJurnal } from "./pengaturan";
import { isPiketPadaTanggal } from "./piket";

export type Hasil = { ok: true; id?: number; jumlahJam?: number } | { ok: false; galat: string };
const gagal = (galat: string): Hasil => ({ ok: false, galat });

/**
 * Privasi alasan ketidakhadiran (uraian & lampiran):
 * HANYA guru bersangkutan, Waka Kurikulum, dan Kepala Sekolah.
 * Kajur, Guru Piket, Guru lain, dan Admin TIDAK pernah boleh melihat uraian maupun lampiran.
 */
export function bolehLihatSensitifBerhalangan(p: Pick<KonteksPengguna, "id" | "peran">, guruId: string): boolean {
  if (p.peran.every((r) => r === "ADMIN")) return false;
  return p.id === guruId || p.peran.includes("WAKA_KURIKULUM") || p.peran.includes("KEPSEK");
}

export type InputBerhalangan = {
  guruId?: string; // hanya boleh berbeda dari aktor jika Waka atau Piket hari ini (mendadak)
  tanggalMulai: string;
  tanggalSelesai: string;
  kategori: KategoriBerhalangan;
  uraian?: string | null;
  tugasSiswa?: string | null;
  lampiran?: { kunci: string; nama: string; mime: string; ukuran: number } | null;
  /** Opsional: subset pasangan "YYYY-MM-DD:slotId" yang dipilih. Jika kosong, semua jam terdampak pada rentang. */
  pilihJam?: string[];
};

export async function laporBerhalangan(aktor: KonteksPengguna, input: InputBerhalangan): Promise<Hasil> {
  if (aktor.peran.every((r) => r === "ADMIN")) return gagal("Admin tidak dapat melaporkan ketidakhadiran guru.");
  if (!validYmd(input.tanggalMulai) || !validYmd(input.tanggalSelesai) || input.tanggalSelesai < input.tanggalMulai) {
    return gagal("Rentang tanggal tidak valid.");
  }
  const hariIni = tanggalWita();
  const targetGuruId = input.guruId && input.guruId !== aktor.id ? input.guruId : aktor.id;
  const mendadak = targetGuruId !== aktor.id;

  let peranAktor = "GURU";
  if (mendadak) {
    const waka = aktor.peran.includes("WAKA_KURIKULUM");
    const piketHariIni = await isPiketPadaTanggal(aktor.id, hariIni);
    if (!waka && !piketHariIni) {
      return gagal("Hanya Waka Kurikulum atau Guru Piket yang bertugas hari ini yang dapat mencatat ketidakhadiran guru lain.");
    }
    if (!waka && (input.tanggalMulai !== hariIni || input.tanggalSelesai !== hariIni)) {
      return gagal("Guru Piket hanya dapat mencatat ketidakhadiran mendadak pada tanggal tugasnya hari ini.");
    }
    peranAktor = waka ? "WAKA_KURIKULUM" : "PIKET";
  } else if (!aktor.peran.includes("GURU")) {
    return gagal("Hanya akun Guru yang dapat melaporkan berhalangan sendiri.");
  }

  const guru = await db.guru.findUnique({ where: { penggunaId: targetGuruId }, include: { pengguna: { select: { nama: true, aktif: true } } } });
  if (!guru || !guru.pengguna.aktif) return gagal("Data guru tidak ditemukan.");

  const semester = await db.semester.findFirst({ where: { aktif: true } });
  if (!semester) return gagal("Belum ada semester aktif.");

  const [petaHari, versiList] = await Promise.all([
    petaStatusHari(semester.id, input.tanggalMulai, input.tanggalSelesai),
    db.jadwalVersi.findMany({
      where: { semesterId: semester.id },
      include: { slot: { where: { guruId: targetGuruId } } },
      orderBy: { berlakuMulai: "desc" },
    }),
  ]);

  const subset = input.pilihJam && input.pilihJam.length > 0 ? new Set(input.pilihJam) : null;
  const terdampak: { tanggal: string; jadwalSlotId: number }[] = [];
  for (const tgl of rentangTanggal(input.tanggalMulai, input.tanggalSelesai)) {
    if (petaHari.get(tgl)?.jenis !== "EFEKTIF") continue;
    const versi = versiList.find((v) => {
      const m = dateKeYmd(v.berlakuMulai);
      const s = v.berlakuSampai ? dateKeYmd(v.berlakuSampai) : null;
      return m <= tgl && (!s || s >= tgl);
    });
    if (!versi) continue;
    const hari = hariIso(tgl);
    for (const slot of versi.slot) {
      if (slot.hari !== hari) continue;
      if (subset && !subset.has(`${tgl}:${slot.id}`)) continue;
      terdampak.push({ tanggal: tgl, jadwalSlotId: slot.id });
    }
  }

  if (terdampak.length === 0) {
    return gagal("Tidak ada jam mengajar pada hari efektif di rentang tanggal tersebut.");
  }

  // Pastikan tidak ada slot yang sudah dilaporkan berhalangan aktif
  const bentrok = await db.berhalanganJam.findFirst({
    where: {
      status: { not: "DIBATALKAN" },
      OR: terdampak.map((t) => ({ tanggal: ymdKeDate(t.tanggal), jadwalSlotId: t.jadwalSlotId })),
    },
  });
  if (bentrok) {
    return gagal(`Sebagian jam pada tanggal ${dateKeYmd(bentrok.tanggal)} sudah tercatat berhalangan.`);
  }

  const dibuat = await db.$transaction(async (tx) => {
    const b = await tx.berhalangan.create({
      data: {
        guruId: targetGuruId,
        tanggalMulai: ymdKeDate(input.tanggalMulai),
        tanggalSelesai: ymdKeDate(input.tanggalSelesai),
        kategori: input.kategori,
        uraian: input.uraian?.trim() || null,
        lampiranKunci: input.lampiran?.kunci ?? null,
        lampiranNama: input.lampiran?.nama ?? null,
        lampiranMime: input.lampiran?.mime ?? null,
        lampiranUkuran: input.lampiran?.ukuran ?? null,
        tugasSiswa: input.tugasSiswa?.trim() || null,
        dilaporkanOleh: aktor.id,
        mendadak,
      },
    });
    for (const item of terdampak) {
      await tx.berhalanganJam.create({
        data: { berhalanganId: b.id, tanggal: ymdKeDate(item.tanggal), jadwalSlotId: item.jadwalSlotId, status: "MENUNGGU_PENGGANTI" },
      });
    }
    await tx.jurnalLog.create({
      data: {
        entitas: "BERHALANGAN",
        entitasId: String(b.id),
        aksi: mendadak ? "BERHALANGAN_MENDADAK_DICATAT" : "BERHALANGAN_DILAPORKAN",
        aktorId: aktor.id,
        peranAktor,
        sesudah: {
          guruId: targetGuruId,
          tanggalMulai: input.tanggalMulai,
          tanggalSelesai: input.tanggalSelesai,
          kategori: input.kategori,
          jumlahJam: terdampak.length,
          mendadak,
        },
      },
    });
    return b;
  });

  return { ok: true, id: dibuat.id, jumlahJam: terdampak.length };
}

export type KandidatPengganti = {
  guruId: string;
  nama: string;
  jurusanKode: string | null;
  serumpun: "Mapel sama" | "Satu jurusan" | null;
  jamPenggantiBulanIni: number;
};

/**
 * Pencarian "guru kosong" untuk satu jam pelajaran yang butuh pengganti:
 * - Tidak punya jadwal mengajar tumpang tindih pada hari/tanggal itu.
 * - Tidak punya penugasan pengganti aktif (MENUNGGU_KONFIRMASI / DIKONFIRMASI) pada waktu tumpang tindih.
 * - Tidak sedang berhalangan aktif pada waktu tumpang tindih.
 * Menampilkan penanda serumpun & total jam pengganti bulan ini (WITA) untuk keadilan beban.
 */
export async function cariGuruKosong(tanggalYmd: string, jadwalSlotId: number): Promise<KandidatPengganti[]> {
  const slot = await db.jadwalSlot.findUnique({
    where: { id: jadwalSlotId },
    include: { versi: true, rombel: true, mapel: true },
  });
  if (!slot) return [];

  const versi = (await ambilVersiBerlaku(slot.versi.semesterId, tanggalYmd)) ?? slot.versi;
  const hari = hariIso(tanggalYmd);
  const tglDate = ymdKeDate(tanggalYmd);
  const { awal, akhir } = rentangBulan(tanggalYmd.slice(0, 7) || bulanIniWita());

  const [semuaGuru, slotHariIni, penugasanHariIni, berhalanganHariIni, pengampuSama, bebanBulan] = await Promise.all([
    db.guru.findMany({
      where: { pengguna: { aktif: true }, penggunaId: { not: slot.guruId } },
      include: { pengguna: { select: { id: true, nama: true } }, jurusanInduk: { select: { id: true, kode: true } } },
      orderBy: { pengguna: { nama: "asc" } },
    }),
    db.jadwalSlot.findMany({ where: { versiId: versi.id, hari }, select: { guruId: true, jamKe: true, jamMulai: true, jamSelesai: true } }),
    db.penugasanPengganti.findMany({
      where: { tanggal: tglDate, status: { in: ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI"] } },
      select: { guruPenggantiId: true, jamKe: true, jamMulai: true, jamSelesai: true },
    }),
    db.berhalanganJam.findMany({
      where: { tanggal: tglDate, status: { not: "DIBATALKAN" } },
      include: { berhalangan: { select: { guruId: true } }, jadwalSlot: { select: { jamKe: true, jamMulai: true, jamSelesai: true } } },
    }),
    db.pengampu.findMany({ where: { semesterId: slot.versi.semesterId, mapelId: slot.mapelId }, select: { guruId: true } }),
    db.penugasanPengganti.groupBy({
      by: ["guruPenggantiId"],
      where: {
        tanggal: { gte: ymdKeDate(awal), lte: ymdKeDate(akhir) },
        status: "DIKONFIRMASI",
      },
      _count: { _all: true },
    }),
  ]);

  const sibuk = new Set<string>();
  for (const s of slotHariIni) {
    if (s.jamKe === slot.jamKe || jamTumpangTindih(s.jamMulai, s.jamSelesai, slot.jamMulai, slot.jamSelesai)) sibuk.add(s.guruId);
  }
  for (const p of penugasanHariIni) {
    if (p.jamKe === slot.jamKe || jamTumpangTindih(p.jamMulai, p.jamSelesai, slot.jamMulai, slot.jamSelesai)) sibuk.add(p.guruPenggantiId);
  }
  for (const b of berhalanganHariIni) {
    const js = b.jadwalSlot;
    if (js.jamKe === slot.jamKe || jamTumpangTindih(js.jamMulai, js.jamSelesai, slot.jamMulai, slot.jamSelesai)) sibuk.add(b.berhalangan.guruId);
  }

  const mapelSamaSet = new Set(pengampuSama.map((p) => p.guruId));
  const bebanMap = new Map(bebanBulan.map((b) => [b.guruPenggantiId, b._count._all]));

  const kandidat: KandidatPengganti[] = semuaGuru
    .filter((g) => !sibuk.has(g.penggunaId))
    .map((g) => ({
      guruId: g.penggunaId,
      nama: g.pengguna.nama,
      jurusanKode: g.jurusanInduk?.kode ?? null,
      serumpun: mapelSamaSet.has(g.penggunaId)
        ? "Mapel sama"
        : g.jurusanIndukId === slot.rombel.jurusanId
          ? "Satu jurusan"
          : null,
      jamPenggantiBulanIni: bebanMap.get(g.penggunaId) ?? 0,
    }));

  // Urutkan: serumpun paling relevan dulu, lalu beban bulan ini paling sedikit, lalu nama
  const skorRumpun = (s: KandidatPengganti["serumpun"]) => (s === "Mapel sama" ? 0 : s === "Satu jurusan" ? 1 : 2);
  return kandidat.sort(
    (a, b) => skorRumpun(a.serumpun) - skorRumpun(b.serumpun) || a.jamPenggantiBulanIni - b.jamPenggantiBulanIni || a.nama.localeCompare(b.nama),
  );
}

/**
 * Versi batch dari `cariGuruKosong` untuk layar /hari-ini (menghilangkan query N+1):
 * hanya menjalankan 6 query tetap untuk seluruh jam kosong pada satu tanggal.
 */
export async function cariGuruKosongBanyak(tanggalYmd: string, slotIds: number[]): Promise<Map<number, KandidatPengganti[]>> {
  const hasil = new Map<number, KandidatPengganti[]>();
  const unikIds = [...new Set(slotIds)];
  if (unikIds.length === 0) return hasil;

  const slots = await db.jadwalSlot.findMany({
    where: { id: { in: unikIds } },
    include: { versi: true, rombel: true },
  });
  if (slots.length === 0) return hasil;

  const semesterId = slots[0].versi.semesterId;
  const versi = (await ambilVersiBerlaku(semesterId, tanggalYmd)) ?? slots[0].versi;
  const hari = hariIso(tanggalYmd);
  const tglDate = ymdKeDate(tanggalYmd);
  const { awal, akhir } = rentangBulan(tanggalYmd.slice(0, 7) || bulanIniWita());
  const mapelIds = [...new Set(slots.map((s) => s.mapelId))];

  const [semuaGuru, slotHariIni, penugasanHariIni, berhalanganHariIni, pengampuMapel, bebanBulan] = await Promise.all([
    db.guru.findMany({
      where: { pengguna: { aktif: true } },
      include: { pengguna: { select: { id: true, nama: true } }, jurusanInduk: { select: { id: true, kode: true } } },
      orderBy: { pengguna: { nama: "asc" } },
    }),
    db.jadwalSlot.findMany({ where: { versiId: versi.id, hari }, select: { guruId: true, jamKe: true, jamMulai: true, jamSelesai: true } }),
    db.penugasanPengganti.findMany({
      where: { tanggal: tglDate, status: { in: ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI"] } },
      select: { guruPenggantiId: true, jamKe: true, jamMulai: true, jamSelesai: true },
    }),
    db.berhalanganJam.findMany({
      where: { tanggal: tglDate, status: { not: "DIBATALKAN" } },
      include: { berhalangan: { select: { guruId: true } }, jadwalSlot: { select: { jamKe: true, jamMulai: true, jamSelesai: true } } },
    }),
    db.pengampu.findMany({ where: { semesterId, mapelId: { in: mapelIds } }, select: { guruId: true, mapelId: true } }),
    db.penugasanPengganti.groupBy({
      by: ["guruPenggantiId"],
      where: { tanggal: { gte: ymdKeDate(awal), lte: ymdKeDate(akhir) }, status: "DIKONFIRMASI" },
      _count: { _all: true },
    }),
  ]);

  const bebanMap = new Map(bebanBulan.map((b) => [b.guruPenggantiId, b._count._all]));
  const mapelGuru = new Map<number, Set<string>>();
  for (const p of pengampuMapel) {
    const s = mapelGuru.get(p.mapelId) ?? new Set<string>();
    s.add(p.guruId);
    mapelGuru.set(p.mapelId, s);
  }

  const skorRumpun = (s: KandidatPengganti["serumpun"]) => (s === "Mapel sama" ? 0 : s === "Satu jurusan" ? 1 : 2);
  for (const slot of slots) {
    const sibuk = new Set<string>([slot.guruId]);
    for (const s of slotHariIni) {
      if (s.jamKe === slot.jamKe || jamTumpangTindih(s.jamMulai, s.jamSelesai, slot.jamMulai, slot.jamSelesai)) sibuk.add(s.guruId);
    }
    for (const p of penugasanHariIni) {
      if (p.jamKe === slot.jamKe || jamTumpangTindih(p.jamMulai, p.jamSelesai, slot.jamMulai, slot.jamSelesai)) sibuk.add(p.guruPenggantiId);
    }
    for (const b of berhalanganHariIni) {
      const js = b.jadwalSlot;
      if (js.jamKe === slot.jamKe || jamTumpangTindih(js.jamMulai, js.jamSelesai, slot.jamMulai, slot.jamSelesai)) sibuk.add(b.berhalangan.guruId);
    }
    const samaMapel = mapelGuru.get(slot.mapelId) ?? new Set<string>();
    const list: KandidatPengganti[] = semuaGuru
      .filter((g) => !sibuk.has(g.penggunaId))
      .map((g) => ({
        guruId: g.penggunaId,
        nama: g.pengguna.nama,
        jurusanKode: g.jurusanInduk?.kode ?? null,
        serumpun: (samaMapel.has(g.penggunaId) ? "Mapel sama" : g.jurusanIndukId === slot.rombel.jurusanId ? "Satu jurusan" : null) as KandidatPengganti["serumpun"],
        jamPenggantiBulanIni: bebanMap.get(g.penggunaId) ?? 0,
      }))
      .sort((a, b) => skorRumpun(a.serumpun) - skorRumpun(b.serumpun) || a.jamPenggantiBulanIni - b.jamPenggantiBulanIni || a.nama.localeCompare(b.nama));
    hasil.set(slot.id, list);
  }
  return hasil;
}

async function cekIzinKelolaPengganti(aktor: KonteksPengguna, tanggalJamYmd: string): Promise<{ ok: true; viaPiket: boolean } | { ok: false; galat: string }> {
  if (aktor.peran.includes("WAKA_KURIKULUM")) return { ok: true, viaPiket: false };
  const hariIni = tanggalWita();
  const piket = await isPiketPadaTanggal(aktor.id, hariIni);
  if (!piket) return { ok: false, galat: "Anda tidak memiliki izin menetapkan pengganti." };
  if (tanggalJamYmd !== hariIni) return { ok: false, galat: "Guru Piket hanya berwenang mengatur pengganti untuk tanggal tugasnya hari ini." };
  const pengaturan = await bacaPengaturanJurnal();
  if (!pengaturan.piketBolehTetapkanPengganti) {
    return { ok: false, galat: "Waka Kurikulum saat ini menonaktifkan izin penetapan pengganti oleh Guru Piket." };
  }
  return { ok: true, viaPiket: true };
}

export async function tetapkanPengganti(aktor: KonteksPengguna, berhalanganJamId: number, guruPenggantiId: string): Promise<Hasil> {
  const jam = await db.berhalanganJam.findUnique({
    where: { id: berhalanganJamId },
    include: { berhalangan: true, jadwalSlot: true },
  });
  if (!jam) return gagal("Jam berhalangan tidak ditemukan.");
  if (jam.status === "TERLAKSANA" || jam.status === "DIBATALKAN") return gagal("Status jam ini sudah final dan tidak dapat ditetapkan pengganti.");
  if (guruPenggantiId === jam.berhalangan.guruId) return gagal("Guru yang berhalangan tidak dapat ditetapkan sebagai pengganti dirinya sendiri.");

  const tglYmd = dateKeYmd(jam.tanggal);
  const izin = await cekIzinKelolaPengganti(aktor, tglYmd);
  if (!izin.ok) return gagal(izin.galat);

  // Pastikan kandidat benar-benar kosong
  const kandidat = await cariGuruKosong(tglYmd, jam.jadwalSlotId);
  if (!kandidat.some((k) => k.guruId === guruPenggantiId)) {
    return gagal("Guru tersebut tidak tersedia pada jam ini (sedang mengajar, berhalangan, atau sudah menjadi pengganti).");
  }

  try {
    const p = await db.$transaction(async (tx) => {
      // Batalkan penugasan sebelumnya yang belum dikonfirmasi bila diganti orang lain
      await tx.penugasanPengganti.updateMany({
        where: { berhalanganJamId, status: { in: ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI"] } },
        data: { status: "DIBATALKAN" },
      });
      const baru = await tx.penugasanPengganti.create({
        data: {
          berhalanganJamId,
          tanggal: jam.tanggal,
          jamKe: jam.jadwalSlot.jamKe,
          jamMulai: jam.jadwalSlot.jamMulai,
          jamSelesai: jam.jadwalSlot.jamSelesai,
          guruPenggantiId,
          ditetapkanOleh: aktor.id,
          viaPiket: izin.viaPiket,
          status: "MENUNGGU_KONFIRMASI",
        },
      });
      await tx.berhalanganJam.update({ where: { id: berhalanganJamId }, data: { status: "PENGGANTI_DITETAPKAN" } });
      await tx.jurnalLog.create({
        data: {
          entitas: "PENGGANTI",
          entitasId: String(baru.id),
          aksi: "PENGGANTI_DITETAPKAN",
          aktorId: aktor.id,
          peranAktor: izin.viaPiket ? "PIKET" : "WAKA_KURIKULUM",
          sesudah: { berhalanganJamId, tanggal: tglYmd, guruPenggantiId, viaPiket: izin.viaPiket },
        },
      });
      return baru;
    });
    return { ok: true, id: p.id };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return gagal("Guru tersebut baru saja ditetapkan pada jam yang sama. Muat ulang halaman.");
    }
    console.error("Gagal menetapkan pengganti", e);
    return gagal("Gagal menetapkan guru pengganti.");
  }
}

export async function tandaiTanpaPengganti(aktor: KonteksPengguna, berhalanganJamId: number, catatan?: string): Promise<Hasil> {
  const jam = await db.berhalanganJam.findUnique({ where: { id: berhalanganJamId } });
  if (!jam) return gagal("Jam berhalangan tidak ditemukan.");
  if (jam.status === "TERLAKSANA" || jam.status === "DIBATALKAN") return gagal("Status jam sudah final.");

  const izin = await cekIzinKelolaPengganti(aktor, dateKeYmd(jam.tanggal));
  if (!izin.ok) return gagal(izin.galat);

  await db.$transaction(async (tx) => {
    await tx.penugasanPengganti.updateMany({
      where: { berhalanganJamId, status: { in: ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI"] } },
      data: { status: "DIBATALKAN" },
    });
    await tx.berhalanganJam.update({
      where: { id: berhalanganJamId },
      data: { status: "TANPA_PENGGANTI", catatanKeputusan: catatan?.trim() || "Tugas mandiri siswa" },
    });
    await tx.jurnalLog.create({
      data: {
        entitas: "BERHALANGAN",
        entitasId: String(berhalanganJamId),
        aksi: "TANPA_PENGGANTI",
        aktorId: aktor.id,
        peranAktor: izin.viaPiket ? "PIKET" : "WAKA_KURIKULUM",
        sebelum: { status: jam.status },
        sesudah: { status: "TANPA_PENGGANTI", catatan: catatan?.trim() || "Tugas mandiri siswa" },
      },
    });
  });
  return { ok: true, id: berhalanganJamId };
}

export async function batalkanBerhalanganJam(aktor: KonteksPengguna, berhalanganJamId: number, alasan?: string): Promise<Hasil> {
  const jam = await db.berhalanganJam.findUnique({ where: { id: berhalanganJamId }, include: { berhalangan: true } });
  if (!jam) return gagal("Jam berhalangan tidak ditemukan.");
  if (jam.status === "TERLAKSANA" || jam.status === "DIBATALKAN") return gagal("Status jam sudah final.");

  const pemilik = aktor.id === jam.berhalangan.guruId;
  let peran = "GURU";
  if (!pemilik) {
    const izin = await cekIzinKelolaPengganti(aktor, dateKeYmd(jam.tanggal));
    if (!izin.ok) return gagal("Anda tidak berwenang membatalkan jam berhalangan ini.");
    peran = izin.viaPiket ? "PIKET" : "WAKA_KURIKULUM";
  }

  await db.$transaction(async (tx) => {
    await tx.penugasanPengganti.updateMany({
      where: { berhalanganJamId, status: { in: ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI"] } },
      data: { status: "DIBATALKAN" },
    });
    await tx.berhalanganJam.update({ where: { id: berhalanganJamId }, data: { status: "DIBATALKAN", catatanKeputusan: alasan?.trim() || null } });
    await tx.jurnalLog.create({
      data: {
        entitas: "BERHALANGAN",
        entitasId: String(berhalanganJamId),
        aksi: "BERHALANGAN_DIBATALKAN",
        aktorId: aktor.id,
        peranAktor: peran,
        sebelum: { status: jam.status },
        sesudah: { status: "DIBATALKAN" },
        alasan: alasan?.trim() || null,
      },
    });
  });
  return { ok: true, id: berhalanganJamId };
}

export async function responsPengganti(guru: KonteksPengguna, penugasanId: number, terima: boolean, alasanTolak?: string): Promise<Hasil> {
  const p = await db.penugasanPengganti.findUnique({ where: { id: penugasanId }, include: { berhalanganJam: true } });
  if (!p || p.guruPenggantiId !== guru.id) return gagal("Tugas pengganti tidak ditemukan.");
  if (p.status !== "MENUNGGU_KONFIRMASI") return gagal("Tugas pengganti ini sudah direspons atau dibatalkan.");

  const alasan = (alasanTolak ?? "").trim();
  if (!terima && !alasan) return gagal("Alasan penolakan wajib diisi.");

  await db.$transaction(async (tx) => {
    await tx.penugasanPengganti.update({
      where: { id: penugasanId },
      data: { status: terima ? "DIKONFIRMASI" : "DITOLAK", alasanTolak: terima ? null : alasan, diresponsAt: new Date() },
    });
    await tx.berhalanganJam.update({
      where: { id: p.berhalanganJamId },
      data: { status: terima ? "PENGGANTI_KONFIRMASI" : "MENUNGGU_PENGGANTI" },
    });
    await tx.jurnalLog.create({
      data: {
        entitas: "PENGGANTI",
        entitasId: String(penugasanId),
        aksi: terima ? "PENGGANTI_KONFIRMASI" : "PENGGANTI_DITOLAK",
        aktorId: guru.id,
        peranAktor: "GURU",
        sebelum: { status: p.status },
        sesudah: { status: terima ? "DIKONFIRMASI" : "DITOLAK" },
        alasan: terima ? null : alasan,
      },
    });
  });
  return { ok: true, id: penugasanId };
}

/**
 * Mengambil data berhalangan pada tanggal tertentu dengan proyeksi privasi ketat:
 * `uraian` dan `lampiran` HANYA disertakan jika `bolehLihatSensitifBerhalangan` bernilai true.
 */
export async function ambilBerhalanganTanggal(pengguna: KonteksPengguna, tanggalYmd: string, filterJurusan?: number[]) {
  if (pengguna.peran.every((r) => r === "ADMIN")) return [];
  const tgl = ymdKeDate(tanggalYmd);
  const rows = await db.berhalanganJam.findMany({
    where: {
      tanggal: tgl,
      status: { not: "DIBATALKAN" },
      ...(filterJurusan ? { jadwalSlot: { rombel: { jurusanId: { in: filterJurusan } } } } : {}),
    },
    include: {
      berhalangan: {
        include: { guru: { include: { pengguna: { select: { id: true, nama: true } } } } },
      },
      jadwalSlot: { include: { mapel: true, rombel: { include: { jurusan: true } } } },
      penugasan: {
        where: { status: { in: ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI"] } },
        include: { guruPengganti: { include: { pengguna: { select: { id: true, nama: true } } } } },
        orderBy: { id: "desc" },
        take: 1,
      },
    },
    orderBy: [{ jadwalSlot: { jamKe: "asc" } }, { id: "asc" }],
  });

  return rows.map((r) => {
    const sensitif = bolehLihatSensitifBerhalangan(pengguna, r.berhalangan.guruId);
    const aktif = r.penugasan[0] ?? null;
    return {
      jamId: r.id,
      berhalanganId: r.berhalanganId,
      tanggal: dateKeYmd(r.tanggal),
      status: r.status,
      catatanKeputusan: r.catatanKeputusan,
      guruId: r.berhalangan.guruId,
      guruNama: r.berhalangan.guru.pengguna.nama,
      kategori: r.berhalangan.kategori,
      mendadak: r.berhalangan.mendadak,
      tugasSiswa: r.berhalangan.tugasSiswa,
      // HANYA diisi untuk pemilik, Waka, dan Kepsek; selalu null untuk Kajur & Piket!
      uraian: sensitif ? r.berhalangan.uraian : null,
      adaLampiran: sensitif && Boolean(r.berhalangan.lampiranKunci),
      lampiranNama: sensitif ? r.berhalangan.lampiranNama : null,
      slotId: r.jadwalSlotId,
      jamKe: r.jadwalSlot.jamKe,
      jamMulai: r.jadwalSlot.jamMulai,
      jamSelesai: r.jadwalSlot.jamSelesai,
      mapel: r.jadwalSlot.mapel.nama,
      rombel: r.jadwalSlot.rombel.nama,
      jurusanKode: r.jadwalSlot.rombel.jurusan.kode,
      pengganti: aktif
        ? { id: aktif.id, guruId: aktif.guruPenggantiId, nama: aktif.guruPengganti.pengguna.nama, status: aktif.status }
        : null,
    };
  });
}
