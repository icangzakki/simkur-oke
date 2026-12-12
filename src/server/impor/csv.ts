import Papa from "papaparse";

export type GalatBaris = { baris: number; kolom?: string; pesan: string };

export type HasilParse =
  | { ok: true; baris: { nomor: number; data: Record<string, string> }[] }
  | { ok: false; galat: GalatBaris[] };

const MAKS_BARIS = 5000;

/**
 * Membaca CSV (UTF-8, pemisah koma/titik koma terdeteksi otomatis).
 * Nomor baris mengikuti nomor baris di Excel (baris 1 = header).
 */
export function parseCsv(teks: string, kolomDiharapkan: readonly string[]): HasilParse {
  const bersih = teks.replace(/^\uFEFF/, "");
  if (!bersih.trim()) {
    return { ok: false, galat: [{ baris: 1, pesan: "Berkas kosong." }] };
  }

  const hasil = Papa.parse<Record<string, string>>(bersih, {
    header: true,
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t"],
    transformHeader: (h) => h.trim().toLowerCase(),
    transform: (v) => v.trim(),
  });

  const header = hasil.meta.fields ?? [];
  const hilang = kolomDiharapkan.filter((k) => !header.includes(k));
  if (hilang.length) {
    return {
      ok: false,
      galat: [{ baris: 1, pesan: `Kolom wajib tidak ditemukan di baris judul: ${hilang.join(", ")}. Gunakan template yang disediakan.` }],
    };
  }
  if (hasil.data.length === 0) {
    return { ok: false, galat: [{ baris: 2, pesan: "Tidak ada baris data di bawah judul kolom." }] };
  }
  if (hasil.data.length > MAKS_BARIS) {
    return { ok: false, galat: [{ baris: 1, pesan: `Terlalu banyak baris (maksimum ${MAKS_BARIS} per impor).` }] };
  }

  return { ok: true, baris: hasil.data.map((data, i) => ({ nomor: i + 2, data })) };
}

export function buatCsv(kolom: readonly string[], contoh: string[][]) {
  return "\uFEFF" + Papa.unparse({ fields: [...kolom], data: contoh });
}
