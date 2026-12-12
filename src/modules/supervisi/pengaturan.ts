import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { denganCache, hapusCache } from "@/server/cache";

export type AmbangKategori = { nama: string; min: number };

export type PengaturanSupervisi = {
  /** Jika false (bawaan), Waka hanya boleh memberi catatan dan tidak dapat mengubah nilai/skor penilai. */
  wakaBolehUbahNilai: boolean;
  /** Jika true (bawaan), Waka boleh ditugaskan menilai guru. */
  wakaBolehMenilaiGuru: boolean;
  skalaDefault: number;
  ambangKategori: AmbangKategori[];
};

export const BAWAAN_SUPERVISI: PengaturanSupervisi = {
  wakaBolehUbahNilai: false,
  wakaBolehMenilaiGuru: true,
  skalaDefault: 4,
  ambangKategori: [
    { nama: "Sangat Baik", min: 90 },
    { nama: "Baik", min: 75 },
    { nama: "Cukup", min: 60 },
    { nama: "Kurang", min: 0 },
  ],
};

const KUNCI = {
  ubahNilai: "supervisi.waka_boleh_ubah_nilai",
  nilaiGuru: "supervisi.waka_boleh_menilai_guru",
  skala: "supervisi.skala_default",
  ambang: "supervisi.ambang_kategori",
} as const;

export async function bacaPengaturanSupervisi(tx?: Prisma.TransactionClient): Promise<PengaturanSupervisi> {
  const baca = async () => {
    const rows = await (tx ?? db).pengaturan.findMany({ where: { kunci: { in: Object.values(KUNCI) } } });
    const map = new Map(rows.map((r) => [r.kunci, r.nilai]));
    const ambang = map.get(KUNCI.ambang);
    return {
      wakaBolehUbahNilai: typeof map.get(KUNCI.ubahNilai) === "boolean" ? (map.get(KUNCI.ubahNilai) as boolean) : BAWAAN_SUPERVISI.wakaBolehUbahNilai,
      wakaBolehMenilaiGuru: typeof map.get(KUNCI.nilaiGuru) === "boolean" ? (map.get(KUNCI.nilaiGuru) as boolean) : BAWAAN_SUPERVISI.wakaBolehMenilaiGuru,
      skalaDefault: typeof map.get(KUNCI.skala) === "number" ? (map.get(KUNCI.skala) as number) : BAWAAN_SUPERVISI.skalaDefault,
      ambangKategori: Array.isArray(ambang) ? (ambang as AmbangKategori[]) : BAWAAN_SUPERVISI.ambangKategori,
    };
  };
  return tx ? baca() : denganCache("pengaturan:supervisi", baca);
}

export async function simpanPengaturanSupervisi(aktorId: string, baru: PengaturanSupervisi) {
  const terurut = [...baru.ambangKategori].sort((a, b) => b.min - a.min);
  const nilaiBaru: PengaturanSupervisi = { ...baru, ambangKategori: terurut };
  await db.$transaction(async (tx) => {
    const lama = await bacaPengaturanSupervisi(tx);
    const entri: [string, Prisma.InputJsonValue][] = [
      [KUNCI.ubahNilai, nilaiBaru.wakaBolehUbahNilai],
      [KUNCI.nilaiGuru, nilaiBaru.wakaBolehMenilaiGuru],
      [KUNCI.skala, nilaiBaru.skalaDefault],
      [KUNCI.ambang, nilaiBaru.ambangKategori],
    ];
    for (const [kunci, nilai] of entri) {
      await tx.pengaturan.upsert({
        where: { kunci },
        update: { nilai, diubahOleh: aktorId },
        create: { kunci, nilai, diubahOleh: aktorId },
      });
    }
    await tx.supervisiLog.create({
      data: {
        aksi: "PENGATURAN_DIUBAH",
        aktorId,
        peranAktor: "WAKA_KURIKULUM",
        sebelum: lama as unknown as Prisma.InputJsonValue,
        sesudah: nilaiBaru as unknown as Prisma.InputJsonValue,
      },
    });
  });
  hapusCache("pengaturan:supervisi");
}
