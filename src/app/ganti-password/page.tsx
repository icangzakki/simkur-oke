import { wajibLogin } from "@/server/session";
import { FormGanti } from "./form-ganti";

export const metadata = { title: "Ganti Password" };

export default async function HalamanGanti() {
  const pengguna = await wajibLogin();
  return (
    <main className="grid min-h-dvh place-items-center bg-kanvas p-4">
      <div className="kartu w-full max-w-sm">
        <h1 className="text-xl font-bold text-navy-800">Ganti password</h1>
        <p className="mb-5 mt-1 text-sm text-slate-500">
          {pengguna.wajibGantiPassword ? "Demi keamanan, buat password baru sebelum melanjutkan." : "Perbarui password akun Anda."}
        </p>
        <FormGanti />
      </div>
    </main>
  );
}
