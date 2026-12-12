import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { buatCsv, parseCsv, type GalatBaris } from "@/server/impor/csv";
import { dateKeYmd, geserHari, hariIso, jamTumpangTindih, validJam, validYmd, ymdKeDate } from "@/lib/wita";

export const KOLOM_JADWAL = ["hari", "jam_ke", "jam_mulai", "jam_selesai", "email_guru", "kode_mapel", "nama_rombel", "ruang"] as const;

export function templateJadwalCsv() {
  return buatCsv(KOLOM_JADWAL, [
    ["Senin", "1", "07:30", "09:00", "siti@contoh.sch.id", "MTK", "X TKJ 1", "R.101"],
    ["Senin", "2", "09:15", "10:45", "kajur.tkj@contoh.sch.id", "ASJ", "XI TKJ 1", "Lab TKJ 1"],
    ["Selasa", "1", "07:30", "09:00", "dewi@contoh.sch.id", "BIN", "XI TKJ 1", "R.102"],
  ]);
}

const PETA_HARI: Record<string, number> = {
  "1": 1, senin: 1,
  "2": 2, selasa: 2,
  "3": 3, rabu: 3,
  "4": 4, kamis: 4,
  "5": 5, jumat: 5, "jum'at": 5,
  "6": 6, sabtu: 6,
};

export type HasilImporJadwal = {
  ok: boolean;
  diterapkan: boolean;
  versiId?: number;
  jumlahBaris: number;
  galat: GalatBaris[];
};

export async function imporJadwalCsv(
  waka: KonteksPengguna,
  params: { semesterId: number; namaVersi: string; berlakuMulai: string; teksCsv: string; terapkan: boolean; sumber?: string; referensiEksternal?: string },
): Promise<HasilImporJadwal> {
  const kosong: HasilImporJadwal = { ok: false, diterapkan: false, jumlahBaris: 0, galat: [] };
  if (!waka.peran.includes("WAKA_KURIKULUM")) {
    return { ...kosong, galat: [{ baris: 1, pesan: "Hanya Waka Kurikulum yang dapat mengimpor jadwal." }] };
  }
  if (!params.namaVersi.trim()) {
    return { ...kosong, galat: [{ baris: 1, pesan: "Nama versi jadwal wajib diisi (mis. Jadwal Ganjil v1)." }] };
  }
  if (!validYmd(params.berlakuMulai)) {
    return { ...kosong, galat: [{ baris: 1, pesan: "Tanggal mulai berlaku tidak valid (gunakan TTTT-BB-HH)." }] };
  }

  const semester = await db.semester.findUnique({ where: { id: params.semesterId } });
  if (!semester) return { ...kosong, galat: [{ baris: 1, pesan: "Semester tidak ditemukan." }] };

  const parsed = parseCsv(params.teksCsv, KOLOM_JADWAL);
  if (!parsed.ok) return { ...kosong, galat: parsed.galat };

  const [guruList, mapelList, rombelList, pengampuList, versiSama] = await Promise.all([
    db.guru.findMany({ include: { pengguna: { select: { email: true, aktif: true } } } }),
    db.mapel.findMany(),
    db.rombel.findMany({ where: { tahunAjaranId: semester.tahunAjaranId } }),
    db.pengampu.findMany({ where: { semesterId: semester.id } }),
    db.jadwalVersi.findUnique({
      where: { semesterId_berlakuMulai: { semesterId: semester.id, berlakuMulai: ymdKeDate(params.berlakuMulai) } },
    }),
  ]);

  if (versiSama) {
    return {
      ...kosong,
      jumlahBaris: parsed.baris.length,
      galat: [{ baris: 1, pesan: `Sudah ada versi jadwal dengan tanggal mulai berlaku ${params.berlakuMulai}. Gunakan tanggal mulai baru agar riwayat lama tetap utuh.` }],
    };
  }

  const guruByEmail = new Map(guruList.filter((g) => g.pengguna.aktif).map((g) => [g.pengguna.email.toLowerCase(), g.penggunaId]));
  const mapelByKode = new Map(mapelList.map((m) => [m.kode.toUpperCase(), m.id]));
  const rombelByNama = new Map(rombelList.map((r) => [r.nama.toLowerCase(), r.id]));
  const pengampuByKey = new Map(pengampuList.map((p) => [`${p.guruId}|${p.mapelId}|${p.rombelId}`, p.id]));

  const galat: GalatBaris[] = [];
  type SlotRencana = {
    nomor: number; hari: number; jamKe: number; jamMulai: string; jamSelesai: string;
    guruId: string; mapelId: number; rombelId: number; pengampuId: number | null; ruang: string | null;
  };
  const rencana: SlotRencana[] = [];

  for (const { nomor, data: b } of parsed.baris) {
    const awal = galat.length;
    const hari = PETA_HARI[b.hari.toLowerCase()];
    if (!hari) galat.push({ baris: nomor, kolom: "hari", pesan: `Hari '${b.hari}' tidak valid. Gunakan Senin–Sabtu (atau angka 1–6).` });

    const jamKe = Number(b.jam_ke);
    if (!Number.isInteger(jamKe) || jamKe < 1 || jamKe > 20) {
      galat.push({ baris: nomor, kolom: "jam_ke", pesan: `jam_ke '${b.jam_ke}' harus bilangan bulat 1–20.` });
    }

    const jamMulai = b.jam_mulai.padStart(5, "0");
    const jamSelesai = b.jam_selesai.padStart(5, "0");
    if (!validJam(jamMulai)) galat.push({ baris: nomor, kolom: "jam_mulai", pesan: `Jam mulai '${b.jam_mulai}' tidak valid. Gunakan format JJ:MM (mis. 07:30).` });
    if (!validJam(jamSelesai)) galat.push({ baris: nomor, kolom: "jam_selesai", pesan: `Jam selesai '${b.jam_selesai}' tidak valid. Gunakan format JJ:MM (mis. 09:00).` });
    if (validJam(jamMulai) && validJam(jamSelesai) && jamSelesai <= jamMulai) {
      galat.push({ baris: nomor, kolom: "jam_selesai", pesan: "Jam selesai harus lebih akhir daripada jam mulai." });
    }

    const guruId = guruByEmail.get(b.email_guru.toLowerCase());
    if (!guruId) galat.push({ baris: nomor, kolom: "email_guru", pesan: `Guru aktif dengan email '${b.email_guru}' tidak ditemukan di data master.` });

    const mapelId = mapelByKode.get(b.kode_mapel.toUpperCase());
    if (!mapelId) galat.push({ baris: nomor, kolom: "kode_mapel", pesan: `Kode mapel '${b.kode_mapel}' tidak ditemukan di data master.` });

    const rombelId = rombelByNama.get(b.nama_rombel.toLowerCase());
    if (!rombelId) galat.push({ baris: nomor, kolom: "nama_rombel", pesan: `Rombel '${b.nama_rombel}' tidak ditemukan pada tahun ajaran semester ini.` });

    if (galat.length > awal) continue;

    // Deteksi bentrok antar baris dalam CSV (guru atau rombel pada hari yang sama & jam ke sama atau waktu tumpang tindih)
    for (const prev of rencana) {
      if (prev.hari !== hari) continue;
      const tumpang = prev.jamKe === jamKe || jamTumpangTindih(prev.jamMulai, prev.jamSelesai, jamMulai, jamSelesai);
      if (!tumpang) continue;
      if (prev.guruId === guruId) {
        galat.push({ baris: nomor, kolom: "email_guru", pesan: `Jadwal guru '${b.email_guru}' bentrok dengan baris ${prev.nomor}.` });
        break;
      }
      if (prev.rombelId === rombelId) {
        galat.push({ baris: nomor, kolom: "nama_rombel", pesan: `Jadwal rombel '${b.nama_rombel}' bentrok dengan baris ${prev.nomor}.` });
        break;
      }
    }
    if (galat.length > awal) continue;

    rencana.push({
      nomor, hari, jamKe, jamMulai, jamSelesai, guruId: guruId!, mapelId: mapelId!, rombelId: rombelId!,
      pengampuId: pengampuByKey.get(`${guruId}|${mapelId}|${rombelId}`) ?? null,
      ruang: b.ruang || null,
    });
  }

  if (galat.length > 0) {
    return { ok: false, diterapkan: false, jumlahBaris: parsed.baris.length, galat: galat.sort((a, b) => a.baris - b.baris) };
  }
  if (!params.terapkan) {
    return { ok: true, diterapkan: false, jumlahBaris: parsed.baris.length, galat: [] };
  }

  const berlakuDate = ymdKeDate(params.berlakuMulai);
  const versi = await db.$transaction(async (tx) => {
    // Tutup masa berlaku versi sebelumnya yang berlakuMulai < berlakuMulai baru (jika belum berakhir lebih dulu)
    const sebelumnya = await tx.jadwalVersi.findFirst({
      where: { semesterId: semester.id, berlakuMulai: { lt: berlakuDate } },
      orderBy: { berlakuMulai: "desc" },
    });
    const sesudahnya = await tx.jadwalVersi.findFirst({
      where: { semesterId: semester.id, berlakuMulai: { gt: berlakuDate } },
      orderBy: { berlakuMulai: "asc" },
    });
    if (sebelumnya && (!sebelumnya.berlakuSampai || dateKeYmd(sebelumnya.berlakuSampai) >= params.berlakuMulai)) {
      await tx.jadwalVersi.update({
        where: { id: sebelumnya.id },
        data: { berlakuSampai: ymdKeDate(geserHari(params.berlakuMulai, -1)) },
      });
    }

    const v = await tx.jadwalVersi.create({
      data: {
        semesterId: semester.id,
        nama: params.namaVersi.trim(),
        berlakuMulai: berlakuDate,
        berlakuSampai: sesudahnya ? ymdKeDate(geserHari(dateKeYmd(sesudahnya.berlakuMulai), -1)) : null,
        sumber: params.sumber ?? "CSV",
        referensiEksternal: params.referensiEksternal ?? null,
        diimporOleh: waka.id,
      },
    });
    await tx.jadwalSlot.createMany({
      data: rencana.map(({ nomor: _n, ...s }) => ({ ...s, versiId: v.id })),
    });
    await tx.jurnalLog.create({
      data: {
        entitas: "JADWAL",
        entitasId: String(v.id),
        aksi: "JADWAL_DIIMPOR",
        aktorId: waka.id,
        peranAktor: "WAKA_KURIKULUM",
        sesudah: { versiId: v.id, nama: v.nama, berlakuMulai: params.berlakuMulai, jumlahSlot: rencana.length, sumber: v.sumber },
      },
    });
    return v;
  });

  return { ok: true, diterapkan: true, versiId: versi.id, jumlahBaris: rencana.length, galat: [] };
}

/** Mengambil versi jadwal yang berlaku pada tanggal WITA tertentu dalam satu semester. */
export async function ambilVersiBerlaku(semesterId: number, tanggalYmd: string) {
  const tgl = ymdKeDate(tanggalYmd);
  return db.jadwalVersi.findFirst({
    where: {
      semesterId,
      berlakuMulai: { lte: tgl },
      OR: [{ berlakuSampai: null }, { berlakuSampai: { gte: tgl } }],
    },
    orderBy: { berlakuMulai: "desc" },
  });
}

/** Mengambil seluruh slot jadwal pada tanggal WITA tertentu (opsional filter guru/jurusan/rombel). */
export async function ambilSlotTanggal(
  semesterId: number,
  tanggalYmd: string,
  filter?: { guruId?: string; jurusanIds?: number[]; rombelId?: number },
) {
  const versi = await ambilVersiBerlaku(semesterId, tanggalYmd);
  if (!versi) return { versi: null, slot: [] };

  const hari = hariIso(tanggalYmd);
  const slot = await db.jadwalSlot.findMany({
    where: {
      versiId: versi.id,
      hari,
      ...(filter?.guruId ? { guruId: filter.guruId } : {}),
      ...(filter?.rombelId ? { rombelId: filter.rombelId } : {}),
      ...(filter?.jurusanIds ? { rombel: { jurusanId: { in: filter.jurusanIds } } } : {}),
    },
    include: {
      guru: { include: { pengguna: { select: { id: true, nama: true } } } },
      mapel: true,
      rombel: { include: { jurusan: true } },
    },
    orderBy: [{ jamKe: "asc" }, { jamMulai: "asc" }],
  });
  return { versi, slot };
}
