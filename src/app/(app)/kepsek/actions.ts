"use server";

import { revalidatePath } from "next/cache";
import { wajibPeran } from "@/server/session";
import { ubahStatus } from "@/modules/perangkat-ajar/alur";

export type StatusMassal = { galat?: string; sukses?: string };

export async function sahkanMassal(_: StatusMassal, form: FormData): Promise<StatusMassal> {
  const kepsek = await wajibPeran("KEPSEK");
  const ids = form.getAll("id").map(Number).filter(Number.isInteger);
  if (ids.length === 0) return { galat: "Pilih minimal satu dokumen untuk disahkan." };

  let berhasil = 0;
  let gagal = 0;
  for (const id of ids) {
    const r = await ubahStatus(kepsek, id, "SAHKAN");
    if (r.ok) berhasil++;
    else gagal++;
  }
  revalidatePath("/", "layout");
  if (berhasil === 0) return { galat: "Tidak ada dokumen yang berhasil disahkan. Muat ulang halaman lalu coba lagi." };
  return { sukses: gagal > 0 ? `${berhasil} dokumen disahkan, ${gagal} dilewati karena status berubah.` : `${berhasil} dokumen berhasil disahkan.` };
}
