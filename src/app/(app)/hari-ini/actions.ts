"use server";

import { revalidatePath } from "next/cache";
import type { KategoriBerhalangan } from "@prisma/client";
import { wajibLogin } from "@/server/session";
import {
  batalkanBerhalanganJam,
  laporBerhalangan,
  tandaiTanpaPengganti,
  tetapkanPengganti,
} from "@/modules/jurnal/berhalangan";

export type StatusHariIni = { galat?: string; sukses?: string };

export async function aksiTetapkanPengganti(jamId: number, _: StatusHariIni, form: FormData): Promise<StatusHariIni> {
  const pengguna = await wajibLogin();
  const guruId = String(form.get("guruPenggantiId") ?? "");
  if (!guruId) return { galat: "Pilih guru pengganti terlebih dahulu." };
  const r = await tetapkanPengganti(pengguna, jamId, guruId);
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/hari-ini");
  return { sukses: "Guru pengganti ditetapkan (menunggu konfirmasi)." };
}

export async function aksiTanpaPengganti(jamId: number, _: StatusHariIni, form: FormData): Promise<StatusHariIni> {
  const pengguna = await wajibLogin();
  const r = await tandaiTanpaPengganti(pengguna, jamId, String(form.get("catatan") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/hari-ini");
  return { sukses: "Ditandai tanpa pengganti (tugas mandiri)." };
}

export async function aksiBatalkanJam(jamId: number) {
  const pengguna = await wajibLogin();
  await batalkanBerhalanganJam(pengguna, jamId, "Dibatalkan melalui layar Hari Ini");
  revalidatePath("/hari-ini");
}

export async function aksiCatatMendadak(_: StatusHariIni, form: FormData): Promise<StatusHariIni> {
  const pengguna = await wajibLogin();
  const tanggal = String(form.get("tanggal") ?? "");
  const r = await laporBerhalangan(pengguna, {
    guruId: String(form.get("guruId") ?? ""),
    tanggalMulai: tanggal,
    tanggalSelesai: tanggal,
    kategori: String(form.get("kategori") ?? "IZIN") as KategoriBerhalangan,
    uraian: String(form.get("uraian") ?? ""),
    tugasSiswa: String(form.get("tugasSiswa") ?? ""),
  });
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/hari-ini");
  return { sukses: `Ketidakhadiran mendadak dicatat (${r.jumlahJam} jam terdampak).` };
}
