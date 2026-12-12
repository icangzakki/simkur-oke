"use server";

import { revalidatePath } from "next/cache";
import type { StatusRtl } from "@prisma/client";
import { wajibLogin } from "@/server/session";
import { bukaKunciPenilaian, tambahCatatanWaka } from "@/modules/supervisi/penilaian";
import { batalkanJadwalSupervisi } from "@/modules/supervisi/jadwal";
import { buatRtl, tambahTanggapanRtl, ubahProgresRtl, verifikasiRtl } from "@/modules/supervisi/rtl";

export type StatusDetail = { galat?: string; sukses?: string };

export async function aksiCatatanWaka(supervisiId: number, _: StatusDetail, form: FormData): Promise<StatusDetail> {
  const pengguna = await wajibLogin();
  const r = await tambahCatatanWaka(pengguna, supervisiId, String(form.get("isi") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath(`/supervisi/${supervisiId}`);
  return { sukses: "Catatan Waka ditambahkan." };
}

export async function aksiBukaKunci(supervisiId: number, _: StatusDetail, form: FormData): Promise<StatusDetail> {
  const pengguna = await wajibLogin();
  const r = await bukaKunciPenilaian(pengguna, supervisiId, String(form.get("alasan") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  return { sukses: "Kunci penilaian dibuka. Penilai dapat menyunting kembali draf." };
}

export async function aksiBatalkan(supervisiId: number, _: StatusDetail, form: FormData): Promise<StatusDetail> {
  const pengguna = await wajibLogin();
  const r = await batalkanJadwalSupervisi(pengguna, supervisiId, String(form.get("alasan") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  return { sukses: "Jadwal supervisi dibatalkan." };
}

export async function aksiBuatRtl(supervisiId: number, _: StatusDetail, form: FormData): Promise<StatusDetail> {
  const pengguna = await wajibLogin();
  const r = await buatRtl(pengguna, supervisiId, String(form.get("uraian") ?? ""), String(form.get("tenggat") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  return { sukses: "Rencana tindak lanjut dibuat." };
}

export async function aksiProgresRtl(supervisiId: number, rtlId: number, _: StatusDetail, form: FormData): Promise<StatusDetail> {
  const pengguna = await wajibLogin();
  const status = String(form.get("status")) as StatusRtl;
  const r = await ubahProgresRtl(pengguna, rtlId, status, String(form.get("tanggapan") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath(`/supervisi/${supervisiId}`);
  revalidatePath("/guru/supervisi");
  return { sukses: "Progres tindak lanjut diperbarui." };
}

export async function aksiTanggapanRtl(supervisiId: number, rtlId: number, _: StatusDetail, form: FormData): Promise<StatusDetail> {
  const pengguna = await wajibLogin();
  const r = await tambahTanggapanRtl(pengguna, rtlId, String(form.get("isi") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath(`/supervisi/${supervisiId}`);
  return { sukses: "Tanggapan ditambahkan." };
}

export async function aksiVerifikasiRtl(supervisiId: number, rtlId: number, _: StatusDetail, form: FormData): Promise<StatusDetail> {
  const pengguna = await wajibLogin();
  const terima = form.get("keputusan") === "TERIMA";
  const r = await verifikasiRtl(pengguna, rtlId, terima, String(form.get("catatan") ?? ""));
  if (!r.ok) return { galat: r.galat };
  revalidatePath("/", "layout");
  return { sukses: terima ? "Tindak lanjut diverifikasi selesai." : "Tindak lanjut dikembalikan ke status Berjalan." };
}
