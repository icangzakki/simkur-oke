"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { simpanPengaturanSupervisi, type AmbangKategori } from "@/modules/supervisi/pengaturan";

export type StatusPengaturan = { galat?: string; sukses?: string };

export async function aksiSimpanPengaturan(_: StatusPengaturan, form: FormData): Promise<StatusPengaturan> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const skalaDefault = Number(form.get("skalaDefault"));
  if (!Number.isInteger(skalaDefault) || skalaDefault < 2 || skalaDefault > 10) {
    return { galat: "Skala bawaan harus antara 2 sampai 10." };
  }

  const namaList = form.getAll("kat_nama").map((x) => String(x).trim());
  const minList = form.getAll("kat_min").map((x) => Number(x));
  const ambangKategori: AmbangKategori[] = [];
  for (let i = 0; i < namaList.length; i++) {
    if (!namaList[i]) continue;
    const min = minList[i];
    if (Number.isNaN(min) || min < 0 || min > 100) return { galat: `Ambang batas "${namaList[i]}" harus antara 0–100.` };
    ambangKategori.push({ nama: namaList[i], min });
  }
  if (ambangKategori.length < 2) return { galat: "Minimal harus ada 2 kategori hasil." };
  if (!ambangKategori.some((a) => a.min === 0)) return { galat: "Kategori terendah harus memiliki batas minimum 0%." };

  await simpanPengaturanSupervisi(waka.id, {
    wakaBolehUbahNilai: form.get("wakaBolehUbahNilai") === "on",
    wakaBolehMenilaiGuru: form.get("wakaBolehMenilaiGuru") === "on",
    skalaDefault,
    ambangKategori,
  });
  revalidatePath("/waka/supervisi", "layout");
  return { sukses: "Pengaturan supervisi disimpan dan dicatat pada log audit." };
}
