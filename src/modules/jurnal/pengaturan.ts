import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { denganCache, hapusCache } from "@/server/cache";

export type PengaturanJurnal = {
  /** Batas waktu isi jurnal: akhir hari H + N hari efektif WITA (bawaan: 2). */
  batasIsiHariEfektif: number;
  /** Jendela edit guru sesudah kirim (menit, bawaan: 120). */
  jendelaEditMenit: number;
  /** Hari sekolah reguler dalam ISO (1=Senin..6=Sabtu). Bawaan Senin–Jumat. */
  hariSekolah: number[];
  /** Apakah Guru Piket pada hari bertugas diizinkan menetapkan guru pengganti. */
  piketBolehTetapkanPengganti: boolean;
};

export const BAWAAN_JURNAL: PengaturanJurnal = {
  batasIsiHariEfektif: 2,
  jendelaEditMenit: 120,
  hariSekolah: [1, 2, 3, 4, 5],
  piketBolehTetapkanPengganti: true,
};

const KUNCI = {
  batas: "jurnal.batas_isi_hari_efektif",
  edit: "jurnal.jendela_edit_menit",
  hari: "jurnal.hari_sekolah",
  piket: "piket.boleh_tetapkan_pengganti",
} as const;

export async function bacaPengaturanJurnal(tx?: Prisma.TransactionClient): Promise<PengaturanJurnal> {
  const baca = async () => {
    const rows = await (tx ?? db).pengaturan.findMany({ where: { kunci: { in: Object.values(KUNCI) } } });
    const m = new Map(rows.map((r) => [r.kunci, r.nilai]));
    const hari = m.get(KUNCI.hari);
    return {
      batasIsiHariEfektif: typeof m.get(KUNCI.batas) === "number" ? (m.get(KUNCI.batas) as number) : BAWAAN_JURNAL.batasIsiHariEfektif,
      jendelaEditMenit: typeof m.get(KUNCI.edit) === "number" ? (m.get(KUNCI.edit) as number) : BAWAAN_JURNAL.jendelaEditMenit,
      hariSekolah: Array.isArray(hari) && hari.length > 0 ? (hari as number[]) : BAWAAN_JURNAL.hariSekolah,
      piketBolehTetapkanPengganti: typeof m.get(KUNCI.piket) === "boolean" ? (m.get(KUNCI.piket) as boolean) : BAWAAN_JURNAL.piketBolehTetapkanPengganti,
    };
  };
  return tx ? baca() : denganCache("pengaturan:jurnal", baca);
}

export async function simpanPengaturanJurnal(aktorId: string, baru: PengaturanJurnal) {
  const bersih: PengaturanJurnal = {
    batasIsiHariEfektif: Math.max(0, Math.min(14, Math.round(baru.batasIsiHariEfektif))),
    jendelaEditMenit: Math.max(0, Math.min(1440, Math.round(baru.jendelaEditMenit))),
    hariSekolah: [...new Set(baru.hariSekolah.filter((h) => h >= 1 && h <= 6))].sort(),
    piketBolehTetapkanPengganti: Boolean(baru.piketBolehTetapkanPengganti),
  };
  if (bersih.hariSekolah.length === 0) bersih.hariSekolah = [1, 2, 3, 4, 5];

  await db.$transaction(async (tx) => {
    const lama = await bacaPengaturanJurnal(tx);
    const entri: [string, Prisma.InputJsonValue][] = [
      [KUNCI.batas, bersih.batasIsiHariEfektif],
      [KUNCI.edit, bersih.jendelaEditMenit],
      [KUNCI.hari, bersih.hariSekolah],
      [KUNCI.piket, bersih.piketBolehTetapkanPengganti],
    ];
    for (const [kunci, nilai] of entri) {
      await tx.pengaturan.upsert({
        where: { kunci },
        update: { nilai, diubahOleh: aktorId },
        create: { kunci, nilai, diubahOleh: aktorId },
      });
    }
    await tx.jurnalLog.create({
      data: {
        entitas: "PENGATURAN",
        entitasId: "jurnal",
        aksi: "PENGATURAN_DIUBAH",
        aktorId,
        peranAktor: "WAKA_KURIKULUM",
        sebelum: lama as unknown as Prisma.InputJsonValue,
        sesudah: bersih as unknown as Prisma.InputJsonValue,
      },
    });
  });
  hapusCache("pengaturan:jurnal");
}
