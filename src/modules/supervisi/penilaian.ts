import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { bolehBeriCatatanWaka, bolehBukaKunci, bolehNilaiSupervisi, peranUtamaUntukLog } from "./akses";
import { hitungSkor } from "./hitung";
import { bacaPengaturanSupervisi } from "./pengaturan";

export type HasilAksi = { ok: true } | { ok: false; galat: string };
const gagal = (galat: string): HasilAksi => ({ ok: false, galat });

export type InputDraf = {
  skor?: { indikatorId: number; skor: number; catatan?: string }[];
  kesimpulan?: string;
  kekuatan?: string;
  areaPerbaikan?: string;
};

export async function simpanDrafPenilaian(penilai: KonteksPengguna, supervisiId: number, input: InputDraf): Promise<HasilAksi> {
  const s = await db.supervisi.findUnique({
    where: { id: supervisiId },
    include: {
      instrumen: { include: { aspek: { include: { indikator: { select: { id: true } } } } } },
    },
  });
  if (!s || !bolehNilaiSupervisi(penilai, s)) return gagal("Anda tidak berwenang mengisi penilaian ini atau nilai sudah dikunci.");

  const validIndikator = new Set(s.instrumen.aspek.flatMap((a) => a.indikator.map((i) => i.id)));
  const daftarSkor = input.skor ?? [];
  for (const item of daftarSkor) {
    if (!validIndikator.has(item.indikatorId)) return gagal("Indikator tidak cocok dengan instrumen supervisi ini.");
    if (!Number.isInteger(item.skor) || item.skor < 1 || item.skor > s.instrumen.skalaMaks) {
      return gagal(`Skor harus bilangan bulat antara 1 sampai ${s.instrumen.skalaMaks}.`);
    }
  }

  try {
    await db.$transaction(async (tx) => {
      if (s.status === "DIJADWALKAN") {
        const n = await tx.supervisi.updateMany({ where: { id: supervisiId, status: "DIJADWALKAN" }, data: { status: "DRAF" } });
        if (n.count === 1) {
          await tx.supervisiLog.create({
            data: { supervisiId, aksi: "PENILAIAN_DIMULAI", aktorId: penilai.id, peranAktor: peranUtamaUntukLog(penilai), sebelum: { status: "DIJADWALKAN" }, sesudah: { status: "DRAF" } },
          });
        }
      }

      for (const item of daftarSkor) {
        await tx.supervisiSkor.upsert({
          where: { supervisiId_indikatorId: { supervisiId, indikatorId: item.indikatorId } },
          update: { skor: item.skor, catatan: item.catatan?.trim() || null },
          create: { supervisiId, indikatorId: item.indikatorId, skor: item.skor, catatan: item.catatan?.trim() || null },
        });
      }

      if (input.kesimpulan !== undefined || input.kekuatan !== undefined || input.areaPerbaikan !== undefined) {
        const lama = await tx.supervisiHasil.findUnique({ where: { supervisiId } });
        await tx.supervisiHasil.upsert({
          where: { supervisiId },
          update: {
            kesimpulan: input.kesimpulan ?? lama?.kesimpulan ?? "",
            kekuatan: input.kekuatan ?? lama?.kekuatan ?? "",
            areaPerbaikan: input.areaPerbaikan ?? lama?.areaPerbaikan ?? "",
          },
          create: {
            supervisiId,
            kesimpulan: input.kesimpulan ?? "",
            kekuatan: input.kekuatan ?? "",
            areaPerbaikan: input.areaPerbaikan ?? "",
          },
        });
      }
    });
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("dikunci")) return gagal("Nilai supervisi sudah dikunci dan tidak dapat diubah.");
    console.error("Gagal simpan draf supervisi", e);
    return gagal("Gagal menyimpan draf penilaian.");
  }
}

export async function kunciPenilaian(penilai: KonteksPengguna, supervisiId: number): Promise<HasilAksi> {
  const [s, pengaturan] = await Promise.all([
    db.supervisi.findUnique({
      where: { id: supervisiId },
      include: {
        instrumen: {
          include: {
            aspek: { orderBy: { urutan: "asc" }, include: { indikator: { orderBy: { urutan: "asc" } } } },
          },
        },
        skor: true,
        hasil: true,
      },
    }),
    bacaPengaturanSupervisi(),
  ]);

  if (!s || !bolehNilaiSupervisi(penilai, s)) return gagal("Anda tidak berwenang mengunci penilaian ini atau nilai sudah dikunci.");

  const petaSkor = new Map(s.skor.map((x) => [x.indikatorId, x]));
  for (const a of s.instrumen.aspek) {
    for (const ind of a.indikator) {
      const isi = petaSkor.get(ind.id);
      if (!isi) return gagal(`Indikator ${a.urutan}.${ind.urutan} ("${ind.uraian.slice(0, 40)}…") belum diberi skor.`);
      if (isi.skor === 1 && !isi.catatan?.trim()) {
        return gagal(`Indikator ${a.urutan}.${ind.urutan} diberi skor 1 sehingga wajib disertai catatan penjelasan.`);
      }
    }
  }

  const skorMap: Record<number, number> = {};
  for (const x of s.skor) skorMap[x.indikatorId] = x.skor;

  const hasilHitung = hitungSkor(
    s.instrumen.aspek.map((a) => ({ id: a.id, bobot: Number(a.bobot), indikator: a.indikator.map((i) => ({ id: i.id, bobot: Number(i.bobot) })) })),
    skorMap,
    s.instrumen.skalaMaks,
    pengaturan.ambangKategori,
  );
  if (hasilHitung.skorAkhir === null || hasilHitung.persen === null || !hasilHitung.kategori) {
    return gagal("Skor akhir belum dapat dihitung. Pastikan seluruh indikator terisi.");
  }

  return db.$transaction(async (tx) => {
    // Simpan & bekukan hasil sebelum status berubah menjadi TERKUNCI (trigger menolak tulis sesudah TERKUNCI).
    await tx.supervisiHasil.upsert({
      where: { supervisiId },
      update: {
        skorAkhir: hasilHitung.skorAkhir!,
        persen: hasilHitung.persen!,
        kategori: hasilHitung.kategori!,
        ambangSnapshot: pengaturan.ambangKategori as unknown as Prisma.InputJsonValue,
      },
      create: {
        supervisiId,
        kesimpulan: s.hasil?.kesimpulan ?? "",
        kekuatan: s.hasil?.kekuatan ?? "",
        areaPerbaikan: s.hasil?.areaPerbaikan ?? "",
        skorAkhir: hasilHitung.skorAkhir!,
        persen: hasilHitung.persen!,
        kategori: hasilHitung.kategori!,
        ambangSnapshot: pengaturan.ambangKategori as unknown as Prisma.InputJsonValue,
      },
    });

    const n = await tx.supervisi.updateMany({
      where: { id: supervisiId, status: { in: ["DIJADWALKAN", "DRAF"] } },
      data: { status: "TERKUNCI", dikunciAt: new Date(), dikunciOleh: penilai.id },
    });
    if (n.count !== 1) return gagal("Status supervisi baru saja berubah. Muat ulang halaman.");

    await tx.supervisiLog.create({
      data: {
        supervisiId,
        aksi: "DIKUNCI",
        aktorId: penilai.id,
        peranAktor: peranUtamaUntukLog(penilai),
        sebelum: { status: s.status },
        sesudah: { status: "TERKUNCI", skorAkhir: hasilHitung.skorAkhir, persen: hasilHitung.persen, kategori: hasilHitung.kategori },
      },
    });
    return { ok: true };
  });
}

export async function tambahCatatanWaka(waka: KonteksPengguna, supervisiId: number, isiMentah: string, indikatorId?: number | null): Promise<HasilAksi> {
  const isi = isiMentah.trim();
  if (!isi) return gagal("Isi catatan Waka tidak boleh kosong.");

  const s = await db.supervisi.findUnique({ where: { id: supervisiId } });
  if (!s || !bolehBeriCatatanWaka(waka, s)) {
    return gagal("Anda tidak berwenang memberi catatan Waka pada supervisi ini.");
  }

  await db.$transaction(async (tx) => {
    const c = await tx.supervisiCatatanWaka.create({
      data: { supervisiId, indikatorId: indikatorId ?? null, penulisId: waka.id, isi },
    });
    await tx.supervisiLog.create({
      data: {
        supervisiId,
        aksi: "CATATAN_WAKA",
        aktorId: waka.id,
        peranAktor: "WAKA_KURIKULUM",
        sesudah: { catatanId: c.id, indikatorId: c.indikatorId, isi },
      },
    });
  });
  return { ok: true };
}

export async function bukaKunciPenilaian(aktor: KonteksPengguna, supervisiId: number, alasanMentah: string): Promise<HasilAksi> {
  const alasan = alasanMentah.trim();
  if (!alasan) return gagal("Alasan pembukaan kunci wajib diisi.");

  const s = await db.supervisi.findUnique({ where: { id: supervisiId } });
  if (!s || !bolehBukaKunci(aktor, s)) {
    return gagal("Anda tidak berwenang membuka kunci supervisi ini.");
  }

  return db.$transaction(async (tx) => {
    const n = await tx.supervisi.updateMany({
      where: { id: supervisiId, status: "TERKUNCI" },
      data: { status: "DRAF", jumlahBukaKunci: { increment: 1 } },
    });
    if (n.count !== 1) return gagal("Supervisi sudah tidak dalam status terkunci.");

    await tx.supervisiLog.create({
      data: {
        supervisiId,
        aksi: "KUNCI_DIBUKA",
        aktorId: aktor.id,
        peranAktor: peranUtamaUntukLog(aktor, s.peranSubjek === "WAKA_KURIKULUM" ? "KEPSEK" : "WAKA_KURIKULUM"),
        sebelum: { status: "TERKUNCI" },
        sesudah: { status: "DRAF", jumlahBukaKunci: s.jumlahBukaKunci + 1 },
        alasan,
      },
    });
    return { ok: true };
  });
}
