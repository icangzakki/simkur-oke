"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { JENIS_IMPOR, prosesImpor, type HasilImpor, type JenisImpor } from "@/server/impor/jenis";

export type StatusImpor = { galatUmum?: string; hasil?: HasilImpor; mode?: "periksa" | "terapkan"; jenis?: JenisImpor };

const MAKS_BYTE = 2 * 1024 * 1024;

export async function jalankanImpor(_: StatusImpor, form: FormData): Promise<StatusImpor> {
  const admin = await wajibPeran("ADMIN");
  const jenis = String(form.get("jenis"));
  if (!(JENIS_IMPOR as readonly string[]).includes(jenis)) return { galatUmum: "Pilih jenis data yang diimpor." };
  const berkas = form.get("berkas");
  if (!(berkas instanceof File) || berkas.size === 0) return { galatUmum: "Pilih berkas CSV terlebih dahulu." };
  if (berkas.size > MAKS_BYTE) return { galatUmum: "Ukuran berkas maksimum 2 MB." };
  if (!/\.csv$/i.test(berkas.name)) return { galatUmum: "Berkas harus berekstensi .csv (simpan dari Excel sebagai CSV UTF-8)." };

  const mode = form.get("mode") === "terapkan" ? "terapkan" : "periksa";
  try {
    const hasil = await prosesImpor(jenis as JenisImpor, await berkas.text(), { terapkan: mode === "terapkan", oleh: admin.id });
    if (hasil.diterapkan) revalidatePath("/admin", "layout");
    return { hasil, mode, jenis: jenis as JenisImpor };
  } catch (e) {
    console.error("Impor gagal", e);
    return { galatUmum: "Impor gagal karena kesalahan di server. Tidak ada data yang disimpan." };
  }
}
