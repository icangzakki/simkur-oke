"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { simpanPengaturanJurnal } from "@/modules/jurnal/pengaturan";

export type StatusPengaturanJurnal = { galat?: string; sukses?: string };

export async function aksiSimpanPengaturanJurnal(_: StatusPengaturanJurnal, form: FormData): Promise<StatusPengaturanJurnal> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const hariSekolah = form.getAll("hari").map(Number).filter((h) => h >= 1 && h <= 6);
  if (hariSekolah.length === 0) return { galat: "Pilih minimal satu hari sekolah reguler." };

  await simpanPengaturanJurnal(waka.id, {
    batasIsiHariEfektif: Number(form.get("batasIsiHariEfektif") ?? 2),
    jendelaEditMenit: Number(form.get("jendelaEditMenit") ?? 120),
    hariSekolah,
    piketBolehTetapkanPengganti: form.get("piketBolehTetapkanPengganti") === "on",
  });
  revalidatePath("/", "layout");
  return { sukses: "Pengaturan jurnal dan piket disimpan." };
}
