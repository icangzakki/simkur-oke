import Link from "next/link";
import { Ikon } from "@/components/ikon";

export const metadata = { title: "Tidak Diizinkan" };

export default function Terlarang() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="kartu max-w-sm text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#f1f0ff]">
          <Ikon nama="gembok" className="size-8" />
        </div>
        <h1 className="mt-3 text-xl font-bold text-navy-800">Anda tidak punya akses</h1>
        <p className="mt-1 text-sm text-[#68668a]">Halaman ini bukan bagian dari tanggung jawab peran Anda.</p>
        <Link href="/" className="tombol mt-4">Kembali ke beranda</Link>
      </div>
    </main>
  );
}
