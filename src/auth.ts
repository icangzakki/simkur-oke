import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "@/server/db";
import { verifyPassword } from "@/server/password";
import { catatPercobaan, terkunci } from "@/server/login-limit";
import { ambilIpKlien } from "@/server/ip";

class AkunTerkunci extends CredentialsSignin {
  code = "terkunci";
}

const skemaLogin = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/masuk" },
  trustHost: true,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = skemaLogin.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const ip = ambilIpKlien(request.headers) ?? "tidak-diketahui";

        if (await terkunci(email, ip)) throw new AkunTerkunci();

        const pengguna = await db.pengguna.findUnique({ where: { email } });
        // Verifikasi tetap dijalankan agar waktu respons tidak membocorkan keberadaan akun.
        const cocok = pengguna
          ? await verifyPassword(pengguna.passwordHash, password)
          : await verifyPassword(DUMMY_HASH, password);
        const berhasil = !!pengguna && pengguna.aktif && cocok;
        await catatPercobaan(email, ip, berhasil);
        if (!berhasil || !pengguna) return null;

        return { id: pengguna.id, name: pengguna.nama, email: pengguna.email };
      },
    }),
  ],
  callbacks: {
    // Token hanya membawa id. Peran selalu dibaca ulang dari database.
    jwt({ token, user }) {
      if (user?.id) token.uid = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
});

const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$Zm9vYmFyZm9vYmFyZm9vYmFyZm9vYmFyZm9vYmFyZm8";
