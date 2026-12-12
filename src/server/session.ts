import { cache } from "react";
import { redirect } from "next/navigation";
import type { KodePeran } from "@prisma/client";
import { auth } from "@/auth";
import { db } from "./db";

export type KonteksPengguna = {
  id: string;
  nama: string;
  email: string;
  wajibGantiPassword: boolean;
  peran: KodePeran[];
  /** Jurusan yang menjadi cakupan peran KAJUR akun ini. */
  jurusanKajur: number[];
};

/** Membaca pengguna + peran dari database pada setiap request (tidak mempercayai token). */
export const getPengguna = cache(async (): Promise<KonteksPengguna | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;

  const p = await db.pengguna.findUnique({
    where: { id },
    select: {
      id: true,
      nama: true,
      email: true,
      aktif: true,
      wajibGantiPassword: true,
      peran: { select: { jurusanId: true, peran: { select: { kode: true } } } },
    },
  });
  if (!p || !p.aktif) return null;

  return {
    id: p.id,
    nama: p.nama,
    email: p.email,
    wajibGantiPassword: p.wajibGantiPassword,
    peran: [...new Set(p.peran.map((x) => x.peran.kode))],
    jurusanKajur: p.peran
      .filter((x) => x.peran.kode === "KAJUR" && x.jurusanId !== null)
      .map((x) => x.jurusanId as number),
  };
});

export async function wajibLogin(): Promise<KonteksPengguna> {
  const pengguna = await getPengguna();
  if (!pengguna) redirect("/masuk");
  return pengguna;
}

/** Halaman/aksi hanya untuk peran tertentu. Selain itu diarahkan ke 403. */
export async function wajibPeran(...diizinkan: KodePeran[]): Promise<KonteksPengguna> {
  const pengguna = await wajibLogin();
  if (!diizinkan.some((r) => pengguna.peran.includes(r))) redirect("/403");
  return pengguna;
}
