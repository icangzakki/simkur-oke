"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { KategoriKendalaKbm } from "@prisma/client";
import { wajibPeran } from "@/server/session";
import { simpanAtauKirimJurnal } from "@/modules/jurnal/jurnal";

export type StatusKirimJurnal = { galat?: string };

export async function aksiKirimJurnal(_: StatusKirimJurnal, form: FormData): Promise<StatusKirimJurnal> {
  const guru = await wajibPeran("GURU");
  const kewRaw = String(form.get("kewajibanId") ?? "").trim();
  const katRaw = String(form.get("kategoriTidakTerlaksana") ?? "").trim();

  const r = await simpanAtauKirimJurnal(
    guru,
    {
      tanggal: String(form.get("tanggal") ?? ""),
      jadwalSlotId: Number(form.get("jadwalSlotId")),
      terlaksana: form.get("terlaksana") !== "false",
      kategoriTidakTerlaksana: katRaw ? (katRaw as KategoriKendalaKbm) : null,
      alasanTidakTerlaksana: String(form.get("alasanTidakTerlaksana") ?? ""),
      materi: String(form.get("materi") ?? ""),
      ringkasan: String(form.get("ringkasan") ?? ""),
      hadir: Number(form.get("hadir") ?? 0),
      sakit: Number(form.get("sakit") ?? 0),
      izin: Number(form.get("izin") ?? 0),
      alfa: Number(form.get("alfa") ?? 0),
      namaTidakHadir: String(form.get("namaTidakHadir") ?? ""),
      kendala: String(form.get("kendala") ?? ""),
      kewajibanId: kewRaw ? Number(kewRaw) : null,
    },
    true,
  );
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  redirect("/guru/jurnal");
}
