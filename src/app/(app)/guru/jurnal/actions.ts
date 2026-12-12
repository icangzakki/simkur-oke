"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { responsPengganti } from "@/modules/jurnal/berhalangan";

export type StatusRespons = { galat?: string; sukses?: string };

export async function aksiResponsPengganti(penugasanId: number, _: StatusRespons, form: FormData): Promise<StatusRespons> {
  const guru = await wajibPeran("GURU");
  const terima = form.get("keputusan") === "TERIMA";
  const r = await responsPengganti(guru, penugasanId, terima, String(form.get("alasanTolak") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  return { sukses: terima ? "Tugas pengganti dikonfirmasi." : "Tugas pengganti ditolak." };
}
