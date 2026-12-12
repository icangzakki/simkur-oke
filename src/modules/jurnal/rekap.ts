import type { KategoriBerhalangan } from "@prisma/client";
import { db } from "@/server/db";
import { dateKeYmd, hariIso, jamWita, rentangTanggal, tanggalWita, ymdKeDate } from "@/lib/wita";
import { petaStatusHari } from "./kalender";

export type RekapGuru = {
  guruId: string;
  nama: string;
  jurusanKode: string | null;
  terjadwal: number;
  terlaksana: number;
  tidakTerlaksana: number;
  belumDiisi: number;
  terlambat: number;
  jamPengganti: number;
  berhalanganJam: number;
};

export type HasilRekap = {
  hariEfektif: number;
  totalTerjadwal: number;
  terlaksana: number;
  tidakTerlaksana: number;
  belumDiisi: number;
  terlambat: number;
  totalJamPengganti: number;
  kelasTanpaPengganti: number;
  perGuru: RekapGuru[];
  trenKetidakhadiran: Record<KategoriBerhalangan, number>;
};

/**
 * Menghitung rekap kepatuhan jurnal, jam pengganti, kelas tanpa pengganti, dan tren ketidakhadiran
 * pada rentang tanggal [mulai..selesai] untuk satu semester. HANYA menghitung hari efektif.
 */
export async function hitungRekapJurnal(params: {
  semesterId: number;
  mulai: string;
  selesai: string;
  jurusanIds?: number[];
  guruId?: string;
  sekarang?: Date;
}): Promise<HasilRekap> {
  const sekarang = params.sekarang ?? new Date();
  const hariIni = tanggalWita(sekarang);
  const jamIni = jamWita(sekarang);
  const batasSampai = params.selesai > hariIni ? hariIni : params.selesai;

  const kosong: HasilRekap = {
    hariEfektif: 0, totalTerjadwal: 0, terlaksana: 0, tidakTerlaksana: 0, belumDiisi: 0,
    terlambat: 0, totalJamPengganti: 0, kelasTanpaPengganti: 0, perGuru: [],
    trenKetidakhadiran: { SAKIT: 0, IZIN: 0, DINAS: 0, LAINNYA: 0 },
  };
  if (params.mulai > batasSampai) return kosong;

  const tglMulai = ymdKeDate(params.mulai);
  const tglSelesai = ymdKeDate(batasSampai);

  const [petaHari, versiList, jurnalList, berhalanganJamList, guruList] = await Promise.all([
    petaStatusHari(params.semesterId, params.mulai, batasSampai),
    db.jadwalVersi.findMany({
      where: { semesterId: params.semesterId },
      include: {
        slot: {
          where: {
            ...(params.guruId ? { guruId: params.guruId } : {}),
            ...(params.jurusanIds ? { rombel: { jurusanId: { in: params.jurusanIds } } } : {}),
          },
          include: { rombel: true },
        },
      },
      orderBy: { berlakuMulai: "desc" },
    }),
    db.jurnal.findMany({
      where: {
        tanggal: { gte: tglMulai, lte: tglSelesai },
        status: "TERKIRIM",
        ...(params.guruId ? { OR: [{ guruTerjadwalId: params.guruId }, { guruPengisiId: params.guruId }] } : {}),
        ...(params.jurusanIds ? { jadwalSlot: { rombel: { jurusanId: { in: params.jurusanIds } } } } : {}),
      },
      select: {
        tanggal: true, jadwalSlotId: true, guruTerjadwalId: true, guruPengisiId: true,
        sebagaiPengganti: true, terlaksana: true, terlambat: true,
      },
    }),
    db.berhalanganJam.findMany({
      where: {
        tanggal: { gte: tglMulai, lte: tglSelesai },
        status: { not: "DIBATALKAN" },
        ...(params.guruId ? { berhalangan: { guruId: params.guruId } } : {}),
        ...(params.jurusanIds ? { jadwalSlot: { rombel: { jurusanId: { in: params.jurusanIds } } } } : {}),
      },
      include: { berhalangan: { select: { guruId: true, kategori: true } } },
    }),
    db.guru.findMany({
      where: {
        pengguna: { aktif: true },
        ...(params.guruId ? { penggunaId: params.guruId } : {}),
      },
      include: { pengguna: { select: { id: true, nama: true } }, jurusanInduk: { select: { kode: true } } },
    }),
  ]);

  const infoGuru = new Map(guruList.map((g) => [g.penggunaId, { nama: g.pengguna.nama, jurusanKode: g.jurusanInduk?.kode ?? null }]));
  const petaRekap = new Map<string, RekapGuru>();
  const pastikan = (guruId: string) => {
    let r = petaRekap.get(guruId);
    if (!r) {
      const info = infoGuru.get(guruId);
      r = {
        guruId, nama: info?.nama ?? "Guru", jurusanKode: info?.jurusanKode ?? null,
        terjadwal: 0, terlaksana: 0, tidakTerlaksana: 0, belumDiisi: 0, terlambat: 0, jamPengganti: 0, berhalanganJam: 0,
      };
      petaRekap.set(guruId, r);
    }
    return r;
  };
  if (params.guruId) pastikan(params.guruId);

  const jurnalByKunci = new Map(jurnalList.map((j) => [`${dateKeYmd(j.tanggal)}|${j.jadwalSlotId}`, j]));
  const berhalanganByKunci = new Map(berhalanganJamList.map((b) => [`${dateKeYmd(b.tanggal)}|${b.jadwalSlotId}`, b]));

  let hariEfektif = 0;
  let totalTerjadwal = 0;
  let terlaksana = 0;
  let tidakTerlaksana = 0;
  let belumDiisi = 0;
  let terlambat = 0;
  let kelasTanpaPengganti = 0;
  const tren: Record<KategoriBerhalangan, number> = { SAKIT: 0, IZIN: 0, DINAS: 0, LAINNYA: 0 };

  for (const tgl of rentangTanggal(params.mulai, batasSampai)) {
    if (petaHari.get(tgl)?.jenis !== "EFEKTIF") continue;
    hariEfektif++;

    const versi = versiList.find((v) => {
      const m = dateKeYmd(v.berlakuMulai);
      const s = v.berlakuSampai ? dateKeYmd(v.berlakuSampai) : null;
      return m <= tgl && (!s || s >= tgl);
    });
    if (!versi) continue;
    const hari = hariIso(tgl);

    for (const slot of versi.slot) {
      if (slot.hari !== hari) continue;
      if (tgl === hariIni && slot.jamSelesai >= jamIni) continue;

      totalTerjadwal++;
      const rGuru = pastikan(slot.guruId);
      rGuru.terjadwal++;

      const kunci = `${tgl}|${slot.id}`;
      const j = jurnalByKunci.get(kunci);
      const b = berhalanganByKunci.get(kunci);

      if (b) {
        rGuru.berhalanganJam++;
        tren[b.berhalangan.kategori]++;
        if (b.status === "TANPA_PENGGANTI" || b.status === "MENUNGGU_PENGGANTI" || b.status === "DILAPORKAN") {
          kelasTanpaPengganti++;
        }
      }

      if (j) {
        if (j.terlaksana) {
          terlaksana++;
          if (!j.sebagaiPengganti) rGuru.terlaksana++;
        } else {
          tidakTerlaksana++;
          if (!j.sebagaiPengganti) rGuru.tidakTerlaksana++;
        }
        if (j.terlambat) {
          terlambat++;
          pastikan(j.guruPengisiId).terlambat++;
        }
      } else if (!b) {
        belumDiisi++;
        rGuru.belumDiisi++;
      }
    }
  }

  // Hitung jam pengganti yang diisi tiap guru pada rentang hari efektif
  let totalJamPengganti = 0;
  for (const j of jurnalList) {
    if (!j.sebagaiPengganti) continue;
    if (petaHari.get(dateKeYmd(j.tanggal))?.jenis !== "EFEKTIF") continue;
    if (params.guruId && j.guruPengisiId !== params.guruId) continue;
    totalJamPengganti++;
    pastikan(j.guruPengisiId).jamPengganti++;
  }

  const perGuru = [...petaRekap.values()].sort((a, b) => b.belumDiisi - a.belumDiisi || a.nama.localeCompare(b.nama));
  return {
    hariEfektif, totalTerjadwal, terlaksana, tidakTerlaksana, belumDiisi,
    terlambat, totalJamPengganti, kelasTanpaPengganti, perGuru, trenKetidakhadiran: tren,
  };
}
