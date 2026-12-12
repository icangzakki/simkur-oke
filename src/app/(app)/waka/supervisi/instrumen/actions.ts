"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { KodePeran } from "@prisma/client";
import { wajibPeran } from "@/server/session";
import {
  arsipkanInstrumen,
  buatSeriInstrumen,
  gandakanInstrumen,
  simpanStrukturInstrumen,
  terbitkanInstrumen,
  type InputAspek,
} from "@/modules/supervisi/instrumen";

export type StatusInstrumenAksi = { galat?: string; sukses?: string };

export async function aksiBuatInstrumen(_: StatusInstrumenAksi, form: FormData): Promise<StatusInstrumenAksi> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const r = await buatSeriInstrumen(waka, {
    nama: String(form.get("nama") ?? ""),
    jenisId: Number(form.get("jenisId")),
    peranSasaran: String(form.get("peranSasaran")) as KodePeran,
    tahunAjaranId: Number(form.get("tahunAjaranId")),
    skalaMaks: Number(form.get("skalaMaks") ?? 4),
  });
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/waka/supervisi/instrumen");
  redirect(`/waka/supervisi/instrumen/${r.id}`);
}

export async function aksiGandakanInstrumen(sumberId: number, form: FormData) {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const ta = Number(form.get("tahunAjaranId")) || undefined;
  const r = await gandakanInstrumen(waka, sumberId, ta);
  if (!r.ok) return;
  revalidatePath("/waka/supervisi/instrumen");
  redirect(`/waka/supervisi/instrumen/${r.id}`);
}

export async function aksiSimpanStruktur(instrumenId: number, _: StatusInstrumenAksi, form: FormData): Promise<StatusInstrumenAksi> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  let aspek: InputAspek[];
  try {
    aspek = JSON.parse(String(form.get("struktur") ?? "[]")) as InputAspek[];
  } catch {
    return { galat: "Format struktur instrumen tidak valid." };
  }
  const r = await simpanStrukturInstrumen(waka, instrumenId, aspek);
  if (!r.ok) return { galat: r.galat };
  revalidatePath(`/waka/supervisi/instrumen/${instrumenId}`);
  return { sukses: "Draf instrumen disimpan." };
}

export async function aksiTerbitkanInstrumen(instrumenId: number, _: StatusInstrumenAksi): Promise<StatusInstrumenAksi> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const r = await terbitkanInstrumen(waka, instrumenId);
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/waka/supervisi/instrumen", "layout");
  return { sukses: "Instrumen diterbitkan dan siap dipakai pada jadwal supervisi." };
}

export async function aksiArsipkanInstrumen(instrumenId: number) {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  await arsipkanInstrumen(waka, instrumenId);
  revalidatePath("/waka/supervisi/instrumen", "layout");
}
