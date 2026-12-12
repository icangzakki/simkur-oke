"use server";

import { revalidatePath } from "next/cache";
import { wajibLogin } from "@/server/session";
import { ubahStatus, type AksiStatus } from "@/modules/perangkat-ajar/alur";

export type StatusAksi = { galat?: string; sukses?: boolean };

const AKSI: AksiStatus[] = ["AJUKAN", "MULAI_TELAAH", "TERUSKAN_KE_WAKA", "VERIFIKASI", "SAHKAN", "KEMBALIKAN"];

export async function jalankanAksi(kewajibanId: number, _: StatusAksi, form: FormData): Promise<StatusAksi> {
  const pengguna = await wajibLogin();
  const aksi = String(form.get("aksi")) as AksiStatus;
  if (!AKSI.includes(aksi)) return { galat: "Aksi tidak dikenal." };
  const hasil = await ubahStatus(pengguna, kewajibanId, aksi, String(form.get("catatan") ?? ""));
  if (!hasil.ok) return { galat: hasil.galat };
  revalidatePath("/", "layout");
  return { sukses: true };
}
