import type { KodePeran } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";

export type Hasil = { ok: true; id?: number } | { ok: false; galat: string };
const gagal = (galat: string): Hasil => ({ ok: false, galat });

export type InputAspek = {
  nama: string;
  bobot?: number;
  indikator: {
    uraian: string;
    bobot?: number;
    deskriptor: { skor: number; uraian: string }[];
  }[];
};

export async function buatSeriInstrumen(
  waka: KonteksPengguna,
  data: { nama: string; jenisId: number; peranSasaran: KodePeran; tahunAjaranId: number; skalaMaks: number },
): Promise<Hasil> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return gagal("Hanya Waka Kurikulum yang dapat mengelola instrumen.");
  if (!data.nama.trim()) return gagal("Nama instrumen wajib diisi.");
  if (data.skalaMaks < 2 || data.skalaMaks > 10) return gagal("Skala penilaian harus antara 2 sampai 10.");

  const inst = await db.$transaction(async (tx) => {
    const seri = await tx.supervisiInstrumenSeri.create({
      data: { nama: data.nama.trim(), jenisId: data.jenisId, peranSasaran: data.peranSasaran },
    });
    const v1 = await tx.supervisiInstrumen.create({
      data: { seriId: seri.id, versi: 1, tahunAjaranId: data.tahunAjaranId, skalaMaks: data.skalaMaks, status: "DRAF", dibuatOleh: waka.id },
    });
    await tx.supervisiLog.create({
      data: { aksi: "INSTRUMEN_DIBUAT", aktorId: waka.id, peranAktor: "WAKA_KURIKULUM", sesudah: { instrumenId: v1.id, seri: seri.nama, versi: 1 } },
    });
    return v1;
  });
  return { ok: true, id: inst.id };
}

/** Menggandakan instrumen yang sudah ada (mis. untuk tahun ajaran baru atau revisi) menjadi versi baru berstatus DRAF. */
export async function gandakanInstrumen(waka: KonteksPengguna, sumberId: number, tahunAjaranId?: number): Promise<Hasil> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return gagal("Hanya Waka Kurikulum yang dapat menggandakan instrumen.");
  const sumber = await db.supervisiInstrumen.findUnique({
    where: { id: sumberId },
    include: { seri: true, aspek: { orderBy: { urutan: "asc" }, include: { indikator: { orderBy: { urutan: "asc" }, include: { deskriptor: { orderBy: { skor: "asc" } } } } } } },
  });
  if (!sumber) return gagal("Instrumen sumber tidak ditemukan.");

  const baru = await db.$transaction(async (tx) => {
    const maks = (await tx.supervisiInstrumen.aggregate({ where: { seriId: sumber.seriId }, _max: { versi: true } }))._max.versi ?? 0;
    const inst = await tx.supervisiInstrumen.create({
      data: {
        seriId: sumber.seriId,
        versi: maks + 1,
        tahunAjaranId: tahunAjaranId ?? sumber.tahunAjaranId,
        skalaMaks: sumber.skalaMaks,
        status: "DRAF",
        dibuatOleh: waka.id,
      },
    });
    for (const a of sumber.aspek) {
      const aBaru = await tx.supervisiAspek.create({ data: { instrumenId: inst.id, urutan: a.urutan, nama: a.nama, bobot: a.bobot } });
      for (const ind of a.indikator) {
        const iBaru = await tx.supervisiIndikator.create({ data: { aspekId: aBaru.id, urutan: ind.urutan, uraian: ind.uraian, bobot: ind.bobot } });
        if (ind.deskriptor.length) {
          await tx.supervisiDeskriptor.createMany({ data: ind.deskriptor.map((d) => ({ indikatorId: iBaru.id, skor: d.skor, uraian: d.uraian })) });
        }
      }
    }
    await tx.supervisiLog.create({
      data: { aksi: "INSTRUMEN_DIGANDAKAN", aktorId: waka.id, peranAktor: "WAKA_KURIKULUM", sebelum: { sumberId }, sesudah: { instrumenId: inst.id, versi: inst.versi } },
    });
    return inst;
  });
  return { ok: true, id: baru.id };
}

/** Menyimpan struktur aspek/indikator/deskriptor pada instrumen berstatus DRAF. */
export async function simpanStrukturInstrumen(waka: KonteksPengguna, instrumenId: number, aspek: InputAspek[]): Promise<Hasil> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return gagal("Hanya Waka Kurikulum yang dapat mengubah instrumen.");
  const inst = await db.supervisiInstrumen.findUnique({ where: { id: instrumenId } });
  if (!inst) return gagal("Instrumen tidak ditemukan.");
  if (inst.status !== "DRAF") return gagal("Instrumen yang sudah terbit tidak dapat diubah. Gandakan untuk membuat versi baru.");

  for (let i = 0; i < aspek.length; i++) {
    if (!aspek[i].nama.trim()) return gagal(`Nama aspek ke-${i + 1} wajib diisi.`);
    for (let j = 0; j < aspek[i].indikator.length; j++) {
      if (!aspek[i].indikator[j].uraian.trim()) return gagal(`Uraian indikator ${i + 1}.${j + 1} wajib diisi.`);
    }
  }

  await db.$transaction(async (tx) => {
    await tx.supervisiAspek.deleteMany({ where: { instrumenId } });
    for (let i = 0; i < aspek.length; i++) {
      const a = aspek[i];
      const aDb = await tx.supervisiAspek.create({
        data: { instrumenId, urutan: i + 1, nama: a.nama.trim(), bobot: a.bobot && a.bobot > 0 ? a.bobot : 1 },
      });
      for (let j = 0; j < a.indikator.length; j++) {
        const ind = a.indikator[j];
        const iDb = await tx.supervisiIndikator.create({
          data: { aspekId: aDb.id, urutan: j + 1, uraian: ind.uraian.trim(), bobot: ind.bobot && ind.bobot > 0 ? ind.bobot : 1 },
        });
        const validDesk = ind.deskriptor.filter((d) => d.skor >= 1 && d.skor <= inst.skalaMaks && d.uraian.trim());
        if (validDesk.length) {
          await tx.supervisiDeskriptor.createMany({
            data: validDesk.map((d) => ({ indikatorId: iDb.id, skor: d.skor, uraian: d.uraian.trim() })),
          });
        }
      }
    }
  });
  return { ok: true, id: instrumenId };
}

export async function terbitkanInstrumen(waka: KonteksPengguna, instrumenId: number): Promise<Hasil> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return gagal("Hanya Waka Kurikulum yang dapat menerbitkan instrumen.");
  const inst = await db.supervisiInstrumen.findUnique({
    where: { id: instrumenId },
    include: { seri: true, aspek: { include: { indikator: { include: { deskriptor: true } } } } },
  });
  if (!inst) return gagal("Instrumen tidak ditemukan.");
  if (inst.status !== "DRAF") return gagal("Hanya instrumen berstatus DRAF yang dapat diterbitkan.");
  if (inst.aspek.length === 0) return gagal("Instrumen harus memiliki minimal 1 aspek sebelum diterbitkan.");
  for (const a of inst.aspek) {
    if (a.indikator.length === 0) return gagal(`Aspek "${a.nama}" belum memiliki indikator.`);
    for (const ind of a.indikator) {
      if (ind.deskriptor.length < inst.skalaMaks) {
        return gagal(`Indikator "${ind.uraian.slice(0, 40)}…" harus memiliki deskriptor lengkap untuk skor 1–${inst.skalaMaks}.`);
      }
    }
  }

  await db.$transaction(async (tx) => {
    await tx.supervisiInstrumen.update({ where: { id: instrumenId }, data: { status: "TERBIT", diterbitkanAt: new Date() } });
    await tx.supervisiLog.create({
      data: { aksi: "INSTRUMEN_DITERBITKAN", aktorId: waka.id, peranAktor: "WAKA_KURIKULUM", sesudah: { instrumenId, seri: inst.seri.nama, versi: inst.versi } },
    });
  });
  return { ok: true, id: instrumenId };
}

export async function arsipkanInstrumen(waka: KonteksPengguna, instrumenId: number): Promise<Hasil> {
  if (!waka.peran.includes("WAKA_KURIKULUM")) return gagal("Hanya Waka Kurikulum yang dapat mengarsipkan instrumen.");
  const inst = await db.supervisiInstrumen.findUnique({ where: { id: instrumenId } });
  if (!inst || inst.status !== "TERBIT") return gagal("Hanya instrumen terbit yang dapat diarsipkan.");
  await db.$transaction(async (tx) => {
    await tx.supervisiInstrumen.update({ where: { id: instrumenId }, data: { status: "ARSIP" } });
    await tx.supervisiLog.create({
      data: { aksi: "INSTRUMEN_DIARSIPKAN", aktorId: waka.id, peranAktor: "WAKA_KURIKULUM", sesudah: { instrumenId } },
    });
  });
  return { ok: true, id: instrumenId };
}
