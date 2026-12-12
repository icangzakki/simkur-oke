"use server";

import { revalidatePath } from "next/cache";
import type { JenisHariKalender } from "@prisma/client";
import { wajibPeran } from "@/server/session";
import { hapusKalenderHari, simpanKalenderHari } from "@/modules/jurnal/kalender";

export type StatusKalender = { galat?: string; sukses?: string };

export async function aksiSimpanKalender(_: StatusKalender, form: FormData): Promise<StatusKalender> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const r = await simpanKalenderHari(waka, {
    semesterId: Number(form.get("semesterId")),
    tanggal: String(form.get("tanggal") ?? ""),
    jenis: String(form.get("jenis") ?? "LIBUR") as JenisHariKalender,
    keterangan: String(form.get("keterangan") ?? ""),
  });
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/waka/jurnal/kalender");
  return { sukses: "Kalender akademik diperbarui." };
}

export async function aksiHapusKalender(id: number) {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  await hapusKalenderHari(waka, id);
  revalidatePath("/waka/jurnal/kalender");
}
