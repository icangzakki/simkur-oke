"use server";

import { revalidatePath } from "next/cache";
import type { KodePeran } from "@prisma/client";
import { wajibPeran } from "@/server/session";
import { batalkanJadwalSupervisi, buatJadwalSupervisi } from "@/modules/supervisi/jadwal";

export type StatusJadwal = { galat?: string; sukses?: string };

const RE_WAKTU = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export async function aksiBuatJadwal(_: StatusJadwal, form: FormData): Promise<StatusJadwal> {
  const pengguna = await wajibPeran("WAKA_KURIKULUM", "KAJUR", "KEPSEK");
  const mulaiStr = String(form.get("mulai") ?? "");
  const selesaiStr = String(form.get("selesai") ?? "");
  if (!RE_WAKTU.test(mulaiStr) || !RE_WAKTU.test(selesaiStr)) {
    return { galat: "Format waktu mulai dan selesai tidak valid." };
  }
  const pengampuRaw = String(form.get("pengampuId") ?? "").trim();

  const r = await buatJadwalSupervisi(pengguna, {
    semesterId: Number(form.get("semesterId")),
    jenisId: Number(form.get("jenisId")),
    instrumenId: Number(form.get("instrumenId")),
    subjekId: String(form.get("subjekId") ?? ""),
    peranSubjek: String(form.get("peranSubjek") ?? "GURU") as KodePeran,
    penilaiId: String(form.get("penilaiId") ?? ""),
    pengampuId: pengampuRaw ? Number(pengampuRaw) : null,
    mulai: new Date(`${mulaiStr}:00+08:00`),
    selesai: new Date(`${selesaiStr}:00+08:00`),
  });
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  const infoPeringatan = r.peringatan && r.peringatan.length > 0 ? ` (${r.peringatan.join(" ")})` : "";
  return { sukses: `Jadwal supervisi berhasil dibuat.${infoPeringatan}` };
}

export async function aksiBatalkanJadwal(supervisiId: number, _: StatusJadwal, form: FormData): Promise<StatusJadwal> {
  const pengguna = await wajibPeran("WAKA_KURIKULUM", "KAJUR", "KEPSEK");
  const r = await batalkanJadwalSupervisi(pengguna, supervisiId, String(form.get("alasan") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  return { sukses: "Jadwal dibatalkan." };
}
