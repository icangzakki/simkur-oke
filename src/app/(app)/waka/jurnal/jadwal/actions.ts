"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { imporJadwalCsv, type HasilImporJadwal } from "@/modules/jurnal/jadwal";

export type StatusImporJadwal = { galatUmum?: string; hasil?: HasilImporJadwal };

export async function aksiImporJadwal(_: StatusImporJadwal, form: FormData): Promise<StatusImporJadwal> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const berkas = form.get("berkas");
  if (!(berkas instanceof File) || berkas.size === 0) return { galatUmum: "Pilih berkas CSV jadwal terlebih dahulu." };
  if (berkas.size > 2 * 1024 * 1024) return { galatUmum: "Ukuran berkas CSV maksimum 2 MB." };
  if (!/\.csv$/i.test(berkas.name)) return { galatUmum: "Berkas harus berekstensi .csv (CSV UTF-8)." };

  const terapkan = form.get("mode") === "terapkan";
  const hasil = await imporJadwalCsv(waka, {
    semesterId: Number(form.get("semesterId")),
    namaVersi: String(form.get("namaVersi") ?? ""),
    berlakuMulai: String(form.get("berlakuMulai") ?? ""),
    teksCsv: await berkas.text(),
    terapkan,
  });
  if (hasil.diterapkan) revalidatePath("/", "layout");
  return { hasil };
}
