"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { bukaKunciJurnal } from "@/modules/jurnal/jurnal";

export type StatusBukaJurnal = { galat?: string; sukses?: string };

export async function aksiBukaKunciJurnal(jurnalId: number, _: StatusBukaJurnal, form: FormData): Promise<StatusBukaJurnal> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const r = await bukaKunciJurnal(waka, jurnalId, String(form.get("alasan") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath(`/jurnal/${jurnalId}`);
  return { sukses: "Kunci jurnal dibuka selama 24 jam ke depan. Guru pengisi dapat menyunting kembali." };
}
