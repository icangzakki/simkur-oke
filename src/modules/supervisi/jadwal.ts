import { Prisma, type KodePeran } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { peranUtamaUntukLog, validasiRelasiPenilaian } from "./akses";
import { bacaPengaturanSupervisi } from "./pengaturan";
import { fmtJamWita, fmtTanggalWita } from "./status";
import { cekJadwalDanBerhalanganUntukSupervisi } from "@/modules/jurnal/integrasi";

export type HasilJadwal = { ok: true; id: number; peringatan?: string[] } | { ok: false; galat: string };
const gagal = (galat: string): HasilJadwal => ({ ok: false, galat });

export type InputJadwal = {
  semesterId: number;
  jenisId: number;
  instrumenId: number;
  subjekId: string;
  peranSubjek: KodePeran;
  penilaiId: string;
  pengampuId?: number | null;
  mulai: Date;
  selesai: Date;
};

export async function buatJadwalSupervisi(penjadwal: KonteksPengguna, input: InputJadwal): Promise<HasilJadwal> {
  if (Number.isNaN(input.mulai.getTime()) || Number.isNaN(input.selesai.getTime()) || input.selesai <= input.mulai) {
    return gagal("Waktu selesai harus lebih akhir daripada waktu mulai.");
  }

  const [pengaturan, jenis, instrumen, subjek, penilai, pengampu] = await Promise.all([
    bacaPengaturanSupervisi(),
    db.supervisiJenis.findUnique({ where: { id: input.jenisId } }),
    db.supervisiInstrumen.findUnique({ where: { id: input.instrumenId }, include: { seri: true } }),
    db.pengguna.findUnique({ where: { id: input.subjekId }, include: { peran: { include: { peran: true } }, guru: true } }),
    db.pengguna.findUnique({ where: { id: input.penilaiId }, include: { peran: { include: { peran: true } } } }),
    input.pengampuId ? db.pengampu.findUnique({ where: { id: input.pengampuId }, include: { rombel: true } }) : null,
  ]);

  if (!jenis || !jenis.aktif) return gagal("Jenis supervisi tidak ditemukan.");
  if (!instrumen || instrumen.status !== "TERBIT") return gagal("Pilih instrumen yang sudah berstatus Terbit.");
  if (instrumen.seri.jenisId !== jenis.id) return gagal("Instrumen yang dipilih tidak sesuai dengan jenis supervisi.");
  if (instrumen.seri.peranSasaran !== input.peranSubjek) return gagal("Instrumen yang dipilih tidak sesuai dengan peran subjek.");
  if (!subjek || !subjek.aktif) return gagal("Subjek yang akan disupervisi tidak ditemukan atau nonaktif.");
  if (!penilai || !penilai.aktif) return gagal("Penilai tidak ditemukan atau nonaktif.");

  if (jenis.perluMapelRombel && !pengampu) {
    return gagal("Supervisi pelaksanaan pembelajaran wajib memilih mata pelajaran dan rombel (pengampu).");
  }
  if (pengampu) {
    if (pengampu.guruId !== input.subjekId) return gagal("Mapel dan rombel yang dipilih bukan milik guru tersebut.");
    if (pengampu.semesterId !== input.semesterId) return gagal("Pengampu tidak berada pada semester yang dipilih.");
  }

  // Tentukan jurusan untuk cakupan Kajur: dari rombel pengampu, atau jurusan induk guru, atau jurusan Kajur subjek.
  const jurusanId =
    pengampu?.rombel.jurusanId ??
    subjek.guru?.jurusanIndukId ??
    subjek.peran.find((x) => x.peran.kode === "KAJUR" && x.jurusanId !== null)?.jurusanId ??
    null;

  const galatRelasi = validasiRelasiPenilaian({
    penjadwal,
    subjekId: input.subjekId,
    peranSubjek: input.peranSubjek,
    peranAktualSubjek: subjek.peran.map((x) => ({ kode: x.peran.kode, jurusanId: x.jurusanId })),
    penilaiId: input.penilaiId,
    peranAktualPenilai: penilai.peran.map((x) => ({ kode: x.peran.kode, jurusanId: x.jurusanId })),
    jurusanId,
    wakaBolehMenilaiGuru: pengaturan.wakaBolehMenilaiGuru,
  });
  if (galatRelasi) return gagal(galatRelasi);

  // Deteksi bentrok secara ramah sebelum constraint EXCLUDE PostgreSQL
  const [bentrokPenilai, bentrokSubjek] = await Promise.all([
    db.supervisi.findFirst({
      where: { penilaiId: input.penilaiId, status: { not: "DIBATALKAN" }, mulai: { lt: input.selesai }, selesai: { gt: input.mulai } },
      include: { subjek: { select: { nama: true } } },
    }),
    db.supervisi.findFirst({
      where: { subjekId: input.subjekId, status: { not: "DIBATALKAN" }, mulai: { lt: input.selesai }, selesai: { gt: input.mulai } },
      include: { penilai: { select: { nama: true } } },
    }),
  ]);
  if (bentrokPenilai) {
    return gagal(`Jadwal bentrok: penilai ${penilai.nama} sudah bertugas pada ${fmtTanggalWita(bentrokPenilai.mulai)} pukul ${fmtJamWita(bentrokPenilai.mulai)}–${fmtJamWita(bentrokPenilai.selesai)}.`);
  }
  if (bentrokSubjek) {
    return gagal(`Jadwal bentrok: ${subjek.nama} sudah terjadwal supervisi pada ${fmtTanggalWita(bentrokSubjek.mulai)} pukul ${fmtJamWita(bentrokSubjek.mulai)}–${fmtJamWita(bentrokSubjek.selesai)}.`);
  }

  try {
    const dibuat = await db.$transaction(async (tx) => {
      const s = await tx.supervisi.create({
        data: {
          semesterId: input.semesterId,
          jenisId: jenis.id,
          instrumenId: instrumen.id,
          subjekId: input.subjekId,
          peranSubjek: input.peranSubjek,
          penilaiId: input.penilaiId,
          pengampuId: pengampu?.id ?? null,
          jurusanId,
          mulai: input.mulai,
          selesai: input.selesai,
          status: "DIJADWALKAN",
          dijadwalkanOleh: penjadwal.id,
        },
      });
      await tx.supervisiLog.create({
        data: {
          supervisiId: s.id,
          aksi: "JADWAL_DIBUAT",
          aktorId: penjadwal.id,
          peranAktor: peranUtamaUntukLog(penjadwal),
          sesudah: { subjekId: s.subjekId, penilaiId: s.penilaiId, mulai: s.mulai.toISOString(), selesai: s.selesai.toISOString(), jenis: jenis.kode },
        },
      });
      return s;
    });
    const peringatan =
      input.peranSubjek === "GURU"
        ? await cekJadwalDanBerhalanganUntukSupervisi({
            semesterId: input.semesterId,
            guruId: input.subjekId,
            rombelId: pengampu?.rombelId ?? null,
            mulai: input.mulai,
            selesai: input.selesai,
          })
        : [];
    return { ok: true, id: dibuat.id, peringatan };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2004") {
      return gagal("Jadwal bentrok dengan supervisi lain pada waktu yang sama.");
    }
    const pesan = e instanceof Error ? e.message : "";
    if (pesan.includes("supervisi_anti_bentrok")) return gagal("Jadwal bentrok dengan supervisi lain pada waktu yang sama.");
    if (pesan.includes("supervisi_bukan_diri_sendiri")) return gagal("Seseorang tidak boleh menilai dirinya sendiri.");
    console.error("Gagal membuat jadwal supervisi", e);
    return gagal("Gagal menyimpan jadwal supervisi. Coba lagi.");
  }
}

export async function batalkanJadwalSupervisi(aktor: KonteksPengguna, supervisiId: number, alasanMentah: string): Promise<HasilJadwal> {
  const alasan = alasanMentah.trim();
  if (!alasan) return gagal("Alasan pembatalan wajib diisi.");

  const s = await db.supervisi.findUnique({ where: { id: supervisiId } });
  if (!s) return gagal("Jadwal supervisi tidak ditemukan.");
  if (s.status !== "DIJADWALKAN" && s.status !== "DRAF") return gagal("Supervisi yang sudah terkunci atau dibatalkan tidak dapat dibatalkan.");

  const boleh =
    (s.peranSubjek !== "GURU" && aktor.peran.includes("KEPSEK")) ||
    (s.peranSubjek === "GURU" && (aktor.peran.includes("WAKA_KURIKULUM") || (aktor.peran.includes("KAJUR") && s.jurusanId !== null && aktor.jurusanKajur.includes(s.jurusanId) && s.penilaiId === aktor.id)));
  if (!boleh || aktor.id === s.subjekId) return gagal("Anda tidak berwenang membatalkan jadwal ini.");

  await db.$transaction(async (tx) => {
    await tx.supervisi.update({ where: { id: supervisiId }, data: { status: "DIBATALKAN" } });
    await tx.supervisiLog.create({
      data: {
        supervisiId,
        aksi: "JADWAL_DIBATALKAN",
        aktorId: aktor.id,
        peranAktor: peranUtamaUntukLog(aktor),
        sebelum: { status: s.status },
        sesudah: { status: "DIBATALKAN" },
        alasan,
      },
    });
  });
  return { ok: true, id: supervisiId };
}
