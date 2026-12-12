"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type KodePeran } from "@prisma/client";
import { z } from "zod";
import { db } from "@/server/db";
import { generatePasswordSementara, hashPassword } from "@/server/password";
import { wajibPeran } from "@/server/session";

export type StatusForm = { galat?: string; sukses?: string; passwordBaru?: string };

const KODE = ["KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU", "ADMIN"] as const;

const skemaAkun = z.object({
  nama: z.string().trim().min(3, "Nama minimal 3 karakter."),
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  nip: z.string().trim().regex(/^(\d{8,20})?$/, "NIP harus angka 8-20 digit.").optional(),
  peran: z.array(z.enum(KODE)).min(1, "Pilih minimal satu peran."),
  kajurJurusan: z.array(z.coerce.number().int()),
});

function bacaForm(form: FormData) {
  return skemaAkun.safeParse({
    nama: form.get("nama"),
    email: form.get("email"),
    nip: String(form.get("nip") ?? ""),
    peran: form.getAll("peran"),
    kajurJurusan: form.getAll("kajur_jurusan"),
  });
}

async function simpanPeran(tx: Prisma.TransactionClient, penggunaId: string, peran: KodePeran[], kajurJurusan: number[]) {
  await tx.peranPengguna.deleteMany({ where: { penggunaId } });
  const baris = await tx.peran.findMany({ where: { kode: { in: peran } } });
  for (const p of baris) {
    if (p.kode === "KAJUR") {
      for (const jurusanId of kajurJurusan) await tx.peranPengguna.create({ data: { penggunaId, peranId: p.id, jurusanId } });
    } else {
      await tx.peranPengguna.create({ data: { penggunaId, peranId: p.id } });
    }
  }
  if (peran.includes("GURU")) {
    await tx.guru.upsert({ where: { penggunaId }, update: {}, create: { penggunaId } });
  }
}

function galatPeran(peran: KodePeran[], kajurJurusan: number[]) {
  if (peran.includes("KAJUR") && kajurJurusan.length === 0) return "Peran Kajur wajib dikaitkan ke minimal satu jurusan.";
  return null;
}

function pesanDb(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "Email atau NIP sudah dipakai akun lain.";
  return "Terjadi kesalahan saat menyimpan. Coba lagi.";
}

export async function buatAkun(_: StatusForm, form: FormData): Promise<StatusForm> {
  await wajibPeran("ADMIN");
  const d = bacaForm(form);
  if (!d.success) return { galat: d.error.issues[0].message };
  const g = galatPeran(d.data.peran, d.data.kajurJurusan);
  if (g) return { galat: g };

  const password = generatePasswordSementara();
  try {
    await db.$transaction(async (tx) => {
      const p = await tx.pengguna.create({
        data: { nama: d.data.nama, email: d.data.email, nip: d.data.nip || null, passwordHash: await hashPassword(password), wajibGantiPassword: true },
      });
      await simpanPeran(tx, p.id, d.data.peran, d.data.kajurJurusan);
    });
  } catch (e) {
    return { galat: pesanDb(e) };
  }
  revalidatePath("/admin/pengguna");
  return { sukses: `Akun ${d.data.email} dibuat. Catat password sementara berikut, tidak akan ditampilkan lagi:`, passwordBaru: password };
}

export async function ubahAkun(id: string, _: StatusForm, form: FormData): Promise<StatusForm> {
  const admin = await wajibPeran("ADMIN");
  const d = bacaForm(form);
  if (!d.success) return { galat: d.error.issues[0].message };
  const g = galatPeran(d.data.peran, d.data.kajurJurusan);
  if (g) return { galat: g };
  const aktif = form.get("aktif") === "on";

  if (id === admin.id && (!aktif || !d.data.peran.includes("ADMIN"))) {
    return { galat: "Anda tidak dapat menonaktifkan akun sendiri atau mencabut peran Admin sendiri." };
  }
  try {
    await db.$transaction(async (tx) => {
      await tx.pengguna.update({ where: { id }, data: { nama: d.data.nama, email: d.data.email, nip: d.data.nip || null, aktif } });
      await simpanPeran(tx, id, d.data.peran, d.data.kajurJurusan);
    });
  } catch (e) {
    return { galat: pesanDb(e) };
  }
  revalidatePath("/admin/pengguna");
  return { sukses: "Perubahan disimpan." };
}

export async function resetPassword(id: string): Promise<StatusForm> {
  await wajibPeran("ADMIN");
  const password = generatePasswordSementara();
  await db.pengguna.update({ where: { id }, data: { passwordHash: await hashPassword(password), wajibGantiPassword: true } });
  return { sukses: "Password direset. Catat password sementara berikut, tidak akan ditampilkan lagi:", passwordBaru: password };
}
