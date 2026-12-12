import type { AmbangKategori } from "./pengaturan";

export type AspekInput = {
  id: number;
  bobot: number;
  indikator: { id: number; bobot: number }[];
};

export type HasilHitung = {
  skorPerAspek: Record<number, number | null>;
  skorAkhir: number | null;
  persen: number | null;
  kategori: string | null;
  terisi: number;
  total: number;
};

export function tentukanKategori(persen: number, ambang: AmbangKategori[]): string {
  const urut = [...ambang].sort((a, b) => b.min - a.min);
  for (const a of urut) {
    if (persen >= a.min) return a.nama;
  }
  return urut.at(-1)?.nama ?? "Kurang";
}

/**
 * Menghitung skor per aspek (rata-rata tertimbang indikator), skor akhir (rata-rata tertimbang aspek),
 * persentase terhadap skala maksimum, dan kategori hasil. Dipakai di server (saat kunci) dan pratinjau form.
 */
export function hitungSkor(
  aspek: AspekInput[],
  skorMap: Record<number, number | undefined>,
  skalaMaks: number,
  ambang: AmbangKategori[],
): HasilHitung {
  const skorPerAspek: Record<number, number | null> = {};
  let total = 0;
  let terisi = 0;
  let jumlahBobotAspek = 0;
  let jumlahSkorAspek = 0;

  for (const a of aspek) {
    let bobotInd = 0;
    let totalInd = 0;
    for (const ind of a.indikator) {
      total++;
      const s = skorMap[ind.id];
      if (typeof s === "number" && s >= 1 && s <= skalaMaks) {
        terisi++;
        const b = ind.bobot > 0 ? ind.bobot : 1;
        bobotInd += b;
        totalInd += s * b;
      }
    }
    if (bobotInd > 0) {
      const nilai = totalInd / bobotInd;
      skorPerAspek[a.id] = Number(nilai.toFixed(2));
      const ba = a.bobot > 0 ? a.bobot : 1;
      jumlahBobotAspek += ba;
      jumlahSkorAspek += nilai * ba;
    } else {
      skorPerAspek[a.id] = null;
    }
  }

  if (jumlahBobotAspek === 0) {
    return { skorPerAspek, skorAkhir: null, persen: null, kategori: null, terisi, total };
  }
  const skorAkhir = Number((jumlahSkorAspek / jumlahBobotAspek).toFixed(2));
  const persen = Number(((skorAkhir / skalaMaks) * 100).toFixed(2));
  return {
    skorPerAspek,
    skorAkhir,
    persen,
    kategori: tentukanKategori(persen, ambang),
    terisi,
    total,
  };
}
