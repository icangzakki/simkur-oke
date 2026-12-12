"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/password";
import { wajibLogin } from "@/server/session";

export type StatusGanti = { galat?: string };

const skema = z
  .object({
    lama: z.string().min(1, "Password lama wajib diisi."),
    baru: z.string().min(10, "Password baru minimal 10 karakter."),
    ulangi: z.string(),
  })
  .refine((v) => v.baru === v.ulangi, { message: "Pengulangan password baru tidak sama.", path: ["ulangi"] })
  .refine((v) => v.baru !== v.lama, { message: "Password baru harus berbeda dari yang lama.", path: ["baru"] });

export async function gantiPassword(_: StatusGanti, form: FormData): Promise<StatusGanti> {
  const pengguna = await wajibLogin();
  const parsed = skema.safeParse({ lama: form.get("lama"), baru: form.get("baru"), ulangi: form.get("ulangi") });
  if (!parsed.success) return { galat: parsed.error.issues[0].message };

  const rekam = await db.pengguna.findUniqueOrThrow({ where: { id: pengguna.id } });
  if (!(await verifyPassword(rekam.passwordHash, parsed.data.lama))) return { galat: "Password lama salah." };

  await db.pengguna.update({
    where: { id: pengguna.id },
    data: { passwordHash: await hashPassword(parsed.data.baru), wajibGantiPassword: false },
  });
  redirect("/");
}
