"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type StatusMasuk = { galat?: string };

export async function masuk(_: StatusMasuk, form: FormData): Promise<StatusMasuk> {
  try {
    await signIn("credentials", {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      redirectTo: "/",
    });
  } catch (e) {
    if (e instanceof AuthError) {
      if (e.type === "CredentialsSignin" && (e as { code?: string }).code === "terkunci") {
        return { galat: "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit." };
      }
      return { galat: "Email atau password salah, atau akun tidak aktif." };
    }
    throw e; // redirect sukses dilempar sebagai galat khusus oleh Next.js
  }
  return {};
}
