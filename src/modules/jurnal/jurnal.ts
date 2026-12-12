import { Prisma, type KategoriKendalaKbm, type StatusJurnal } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { dateKeYmd, geserHari, hariIso, jamWita, rentangTanggal, tanggalWita, validYmd, ymdKeDate } from "@/lib/wita";
import { batasWaktuJurnal, petaStatusHari } from "./kalender";
import { bacaPengaturanJurnal } from "./pengaturan";

export type HasilJurnal = { ok: true; id: number; terlambat?: boolean } | { ok: false; galat: string };
const gagal = (galat: string): HasilJurnal => ({ ok: false, galat });

export function jurnalTerkunci(
  j: { status: StatusJurnal; dikirimAt: Date | null; kunciDibukaSampai: Date | null },
  jendelaEditMenit: number,
  sekarang = new Date(),
): boolean {
  if (j.status === "DRAF") return false;
  if (j.kunciDibukaSampai && j.kunciDibukaSampai > sekarang) return false;
  if (!j.dikirimAt) return false;
  return sekarang.getTime() > j.dikirimAt.getTime() + jendelaEditMenit * 60_000;
}

export function bolehLihatJurnal(
  p: Pick<KonteksPengguna, "id" | "peran" | "jurusanKajur">,
  j: { guruPengisiId: string; guruTerjadwalId: string; jurusanId: number },
): boolean {
  if (p.peran.every((r) => r === "ADMIN")) return false;
  if (p.peran.includes("KEPSEK") || p.peran.includes("WAKA_KURIKULUM")) return true;
  if (p.id === j.guruPengisiId || p.id === j.guruTerjadwalId) return true;
  if (p.peran.includes("KAJUR") && p.jurusanKajur.includes(j.jurusanId)) return true;
  return false;
}

export type InputJurnal = {
  tanggal: string;
  jadwalSlotId: number;
  terlaksana: boolean;
  kategoriTidakTerlaksana?: KategoriKendalaKbm | null;
  alasanTidakTerlaksana?: string | null;
  materi?: string | null;
  ringkasan?: string | null;
  hadir?: number;
  sakit?: number;
  izin?: number;
  alfa?: number;
  namaTidakHadir?: string | null;
  kendala?: string | null;
  kewajibanId?: number | null;
};

export async function simpanAtauKirimJurnal(
  pengguna: KonteksPengguna,
  input: InputJurnal,
  kirimSekarang: boolean,
  sekarang = new Date(),
): Promise<HasilJurnal> {
  if (!pengguna.peran.includes("GURU")) return gagal("Hanya akun Guru yang dapat mengisi jurnal mengajar.");
  if (!validYmd(input.tanggal)) return gagal("Tanggal tidak valid.");
  const tglDate = ymdKeDate(input.tanggal);

  const [slot, pengaturan] = await Promise.all([
    db.jadwalSlot.findUnique({
      where: { id: input.jadwalSlotId },
      include: { versi: true, rombel: true },
    }),
    bacaPengaturanJurnal(),
  ]);
  if (!slot) return gagal("Slot jadwal pelajaran tidak ditemukan.");
  if (slot.hari !== hariIso(input.tanggal)) return gagal("Slot jadwal tidak sesuai dengan hari pada tanggal tersebut.");

  // Verifikasi kewenangan: guru reguler ATAU guru pengganti yang sudah mengonfirmasi tugas.
  let sebagaiPengganti = false;
  let penugasanPenggantiId: number | null = null;
  let berhalanganJamId: number | null = null;

  if (slot.guruId !== pengguna.id) {
    const tugas = await db.penugasanPengganti.findFirst({
      where: {
        guruPenggantiId: pengguna.id,
        tanggal: tglDate,
        status: "DIKONFIRMASI",
        berhalanganJam: { jadwalSlotId: slot.id, status: { in: ["PENGGANTI_KONFIRMASI", "TERLAKSANA"] } },
      },
      include: { berhalanganJam: true },
    });
    if (!tugas) return gagal("Anda tidak terjadwal mengajar maupun dikonfirmasi sebagai pengganti pada jam ini.");
    sebagaiPengganti = true;
    penugasanPenggantiId = tugas.id;
    berhalanganJamId = tugas.berhalanganJamId;
  }

  // Validasi tautan Perangkat Ajar Tahap 1: wajib milik guru pengisi sendiri.
  let kewajibanId: number | null = input.kewajibanId ?? null;
  if (kewajibanId !== null) {
    const kew = await db.kewajiban.findFirst({
      where: { id: kewajibanId, pengampu: { guruId: pengguna.id } },
      select: { id: true },
    });
    if (!kew) return gagal("Dokumen Perangkat Ajar yang ditautkan bukan milik Anda.");
  }

  const hadir = Math.max(0, Math.round(input.hadir ?? 0));
  const sakit = Math.max(0, Math.round(input.sakit ?? 0));
  const izin = Math.max(0, Math.round(input.izin ?? 0));
  const alfa = Math.max(0, Math.round(input.alfa ?? 0));
  const materi = input.materi?.trim() || null;
  const ringkasan = input.ringkasan?.trim() || null;
  const alasanTidak = input.alasanTidakTerlaksana?.trim() || null;

  if (kirimSekarang) {
    if (input.terlaksana) {
      if (!materi) return gagal("Materi / topik pembelajaran wajib diisi.");
      if (!ringkasan) return gagal("Ringkasan kegiatan pembelajaran wajib diisi.");
    } else {
      if (!input.kategoriTidakTerlaksana) return gagal("Pilih kategori alasan pembelajaran tidak terlaksana.");
      if (!alasanTidak) return gagal("Uraian alasan pembelajaran tidak terlaksana wajib diisi.");
    }
  }

  const batas = kirimSekarang ? await batasWaktuJurnal(slot.versi.semesterId, input.tanggal, pengaturan.batasIsiHariEfektif) : null;

  try {
    return await db.$transaction(async (tx) => {
      const lama = await tx.jurnal.findUnique({
        where: { tanggal_jadwalSlotId: { tanggal: tglDate, jadwalSlotId: slot.id } },
      });

      if (lama) {
        if (lama.guruPengisiId !== pengguna.id) {
          return gagal("Jurnal untuk jam pelajaran ini sudah diisi oleh guru lain (duplikat dicegah).");
        }
        if (jurnalTerkunci(lama, pengaturan.jendelaEditMenit, sekarang)) {
          return gagal("Jurnal ini sudah terkunci karena melewati jendela waktu edit. Hubungi Waka Kurikulum untuk membuka kunci.");
        }
      }

      const statusBaru: StatusJurnal = kirimSekarang ? "TERKIRIM" : lama?.status ?? "DRAF";
      const dikirimAt = kirimSekarang ? lama?.dikirimAt ?? sekarang : lama?.dikirimAt ?? null;
      const terlambat = kirimSekarang
        ? lama?.status === "TERKIRIM"
          ? lama.terlambat
          : Boolean(batas && sekarang > batas)
        : lama?.terlambat ?? false;

      const dataUmum = {
        terlaksana: input.terlaksana,
        kategoriTidakTerlaksana: input.terlaksana ? null : (input.kategoriTidakTerlaksana ?? null),
        alasanTidakTerlaksana: input.terlaksana ? null : alasanTidak,
        materi: input.terlaksana ? materi : null,
        ringkasan: input.terlaksana ? ringkasan : null,
        hadir: input.terlaksana ? hadir : 0,
        sakit: input.terlaksana ? sakit : 0,
        izin: input.terlaksana ? izin : 0,
        alfa: input.terlaksana ? alfa : 0,
        namaTidakHadir: input.terlaksana ? input.namaTidakHadir?.trim() || null : null,
        kendala: input.kendala?.trim() || null,
        kewajibanId,
        status: statusBaru,
        terlambat,
        dikirimAt,
      };

      const saved = lama
        ? await tx.jurnal.update({ where: { id: lama.id }, data: dataUmum })
        : await tx.jurnal.create({
            data: {
              tanggal: tglDate,
              jadwalSlotId: slot.id,
              guruTerjadwalId: slot.guruId,
              guruPengisiId: pengguna.id,
              sebagaiPengganti,
              penugasanPenggantiId,
              ...dataUmum,
            },
          });

      if (kirimSekarang && sebagaiPengganti && berhalanganJamId) {
        await tx.berhalanganJam.update({ where: { id: berhalanganJamId }, data: { status: "TERLAKSANA" } });
      }

      if (kirimSekarang) {
        const aksi = lama?.status === "TERKIRIM" ? "JURNAL_DISUNTING" : "JURNAL_DIKIRIM";
        await tx.jurnalLog.create({
          data: {
            entitas: "JURNAL",
            entitasId: String(saved.id),
            aksi,
            aktorId: pengguna.id,
            peranAktor: "GURU",
            sebelum: lama ? { status: lama.status, terlaksana: lama.terlaksana, materi: lama.materi } : undefined,
            sesudah: { status: saved.status, terlaksana: saved.terlaksana, materi: saved.materi, terlambat: saved.terlambat, sebagaiPengganti },
          },
        });
      }

      return { ok: true, id: saved.id, terlambat: saved.terlambat };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return gagal("Jurnal untuk jam pelajaran dan tanggal ini sudah ada (duplikat dicegah).");
    }
    console.error("Gagal menyimpan jurnal", e);
    return gagal("Gagal menyimpan jurnal. Coba lagi.");
  }
}

export async function bukaKunciJurnal(
  waka: KonteksPengguna,
  jurnalId: number,
  alasanMentah: string,
): Promise<{ ok: true } | { ok: false; galat: string }> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return { ok: false, galat: "Hanya Waka Kurikulum yang dapat membuka kunci jurnal." };
  const alasan = alasanMentah.trim();
  if (!alasan) return { ok: false, galat: "Alasan pembukaan kunci jurnal wajib diisi." };

  const j = await db.jurnal.findUnique({ where: { id: jurnalId } });
  if (!j || j.status !== "TERKIRIM") return { ok: false, galat: "Jurnal terkirim tidak ditemukan." };

  const sampai = new Date(Date.now() + 24 * 3600_000);
  await db.$transaction(async (tx) => {
    await tx.jurnal.update({ where: { id: jurnalId }, data: { kunciDibukaSampai: sampai } });
    await tx.jurnalLog.create({
      data: {
        entitas: "JURNAL",
        entitasId: String(jurnalId),
        aksi: "JURNAL_BUKA_KUNCI",
        aktorId: waka.id,
        peranAktor: "WAKA_KURIKULUM",
        sebelum: { kunciDibukaSampai: j.kunciDibukaSampai?.toISOString() ?? null },
        sesudah: { kunciDibukaSampai: sampai.toISOString() },
        alasan,
      },
    });
  });
  return { ok: true };
}

export type SlotBelumDiisi = {
  tanggal: string;
  jadwalSlotId: number;
  jamKe: number;
  jamMulai: string;
  jamSelesai: string;
  mapel: string;
  rombel: string;
  sebagaiPengganti: boolean;
};

/**
 * Menghitung daftar jam pelajaran yang sudah lewat tetapi belum memiliki jurnal TERKIRIM untuk seorang guru.
 * HANYA menghitung hari efektif (hari libur / tanpa KBM tidak pernah muncul di sini).
 */
export async function daftarSlotBelumDiisiGuru(
  guruId: string,
  semesterId: number,
  opsi?: { mulai?: string; sampai?: string; sekarang?: Date },
): Promise<SlotBelumDiisi[]> {
  const sekarang = opsi?.sekarang ?? new Date();
  const hariIni = tanggalWita(sekarang);
  const jamIni = jamWita(sekarang);
  const semester = await db.semester.findUnique({ where: { id: semesterId } });
  if (!semester) return [];

  const semMulai = semester.mulai ? dateKeYmd(semester.mulai) : geserHari(hariIni, -30);
  const mulai = opsi?.mulai ?? (geserHari(hariIni, -30) > semMulai ? geserHari(hariIni, -30) : semMulai);
  const sampai = opsi?.sampai ?? hariIni;
  if (mulai > sampai) return [];

  const [petaHari, versiList, jurnalAda, berhalanganAda, penugasanPengganti] = await Promise.all([
    petaStatusHari(semesterId, mulai, sampai),
    db.jadwalVersi.findMany({
      where: { semesterId },
      include: {
        slot: {
          where: { guruId },
          include: { mapel: true, rombel: true },
        },
      },
      orderBy: { berlakuMulai: "desc" },
    }),
    db.jurnal.findMany({
      where: {
        tanggal: { gte: ymdKeDate(mulai), lte: ymdKeDate(sampai) },
        status: "TERKIRIM",
        OR: [{ guruTerjadwalId: guruId }, { guruPengisiId: guruId }],
      },
      select: { tanggal: true, jadwalSlotId: true },
    }),
    db.berhalanganJam.findMany({
      where: {
        tanggal: { gte: ymdKeDate(mulai), lte: ymdKeDate(sampai) },
        status: { not: "DIBATALKAN" },
        berhalangan: { guruId },
      },
      select: { tanggal: true, jadwalSlotId: true },
    }),
    db.penugasanPengganti.findMany({
      where: {
        guruPenggantiId: guruId,
        tanggal: { gte: ymdKeDate(mulai), lte: ymdKeDate(sampai) },
        status: "DIKONFIRMASI",
      },
      include: { berhalanganJam: { include: { jadwalSlot: { include: { mapel: true, rombel: true } } } } },
    }),
  ]);

  const terkirim = new Set(jurnalAda.map((j) => `${dateKeYmd(j.tanggal)}|${j.jadwalSlotId}`));
  const berhalangan = new Set(berhalanganAda.map((b) => `${dateKeYmd(b.tanggal)}|${b.jadwalSlotId}`));
  const hasil: SlotBelumDiisi[] = [];

  for (const tgl of rentangTanggal(mulai, sampai)) {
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
      // Hanya jam yang sudah selesai (sebelum hari ini, atau hari ini dan jamSelesai < jam sekarang)
      if (tgl === hariIni && slot.jamSelesai >= jamIni) continue;
      const kunci = `${tgl}|${slot.id}`;
      if (terkirim.has(kunci) || berhalangan.has(kunci)) continue;
      hasil.push({
        tanggal: tgl, jadwalSlotId: slot.id, jamKe: slot.jamKe,
        jamMulai: slot.jamMulai, jamSelesai: slot.jamSelesai,
        mapel: slot.mapel.nama, rombel: slot.rombel.nama, sebagaiPengganti: false,
      });
    }
  }

  for (const p of penugasanPengganti) {
    const tgl = dateKeYmd(p.tanggal);
    if (petaHari.get(tgl)?.jenis !== "EFEKTIF") continue;
    if (tgl === hariIni && p.jamSelesai >= jamIni) continue;
    const slot = p.berhalanganJam.jadwalSlot;
    if (terkirim.has(`${tgl}|${slot.id}`)) continue;
    hasil.push({
      tanggal: tgl, jadwalSlotId: slot.id, jamKe: slot.jamKe,
      jamMulai: slot.jamMulai, jamSelesai: slot.jamSelesai,
      mapel: slot.mapel.nama, rombel: slot.rombel.nama, sebagaiPengganti: true,
    });
  }

  return hasil.sort((a, b) => (a.tanggal === b.tanggal ? a.jamKe - b.jamKe : b.tanggal.localeCompare(a.tanggal)));
}
