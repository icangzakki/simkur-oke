"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { wajibLogin } from "@/server/session";
import { kunciPenilaian, simpanDrafPenilaian, type InputDraf } from "@/modules/supervisi/penilaian";

export type StatusKunci = { galat?: string };

export async function aksiKunciPenilaian(supervisiId: number, _: StatusKunci, form: FormData): Promise<StatusKunci> {
  const pengguna = await wajibLogin();
  // Simpan payload terakhir terlebih dahulu agar tidak ada isian terbaru yang hilang sebelum dikunci.
  const mentah = String(form.get("payload") ?? "");
  if (mentah) {
    try {
      const payload = JSON.parse(mentah) as InputDraf;
      const s = await simpanDrafPenilaian(pengguna, supervisiId, payload);
      if (!s.ok) return { galat: s.galat };
    } catch {
      return { galat: "Format data penilaian tidak valid." };
    }
  }
  const r = await kunciPenilaian(pengguna, supervisiId);
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  redirect(`/supervisi/${supervisiId}`);
}
