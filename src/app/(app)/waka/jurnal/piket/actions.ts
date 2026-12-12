"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { hapusPiket, tetapkanPiket } from "@/modules/jurnal/piket";

export type StatusPiket = { galat?: string; sukses?: string };

export async function aksiTambahPiket(_: StatusPiket, form: FormData): Promise<StatusPiket> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const r = await tetapkanPiket(waka, String(form.get("tanggal") ?? ""), String(form.get("penggunaId") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/waka/jurnal/piket");
  return { sukses: "Jadwal Guru Piket ditambahkan." };
}

export async function aksiHapusPiket(id: number) {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  await hapusPiket(waka, id);
  revalidatePath("/waka/jurnal/piket");
}
