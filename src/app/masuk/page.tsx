import { redirect } from "next/navigation";
import { getPengguna } from "@/server/session";
import { FormMasuk } from "./form-masuk";

export const metadata = { title: "Masuk" };

export default async function HalamanMasuk() {
  if (await getPengguna()) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center bg-gradient-to-br from-[#fde078] via-[#f8d05a] to-[#f4c446] p-4">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_rgba(32,30,54,0.16)] sm:grid-cols-2">
        <div className="relative flex flex-col justify-between bg-[#e5e0fa] p-7 text-navy-800">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-black text-white">S</span>
              <span className="text-xl font-extrabold tracking-tight">
                SIMKUR<span className="text-brand-600">.smk</span>
              </span>
            </div>
            <h1 className="mt-7 text-2xl font-extrabold leading-snug">Digitalisasi Kurikulum Merdeka</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#524e73]">
              Perangkat Ajar, Supervisi Pembelajaran, dan Jurnal Mengajar harian dalam satu ruang kerja bersih.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-[#f6ce5c] px-3 py-1 text-[#231f3a]">Perangkat Ajar</span>
            <span className="rounded-full bg-[#4f429c] px-3 py-1 text-white">Supervisi</span>
            <span className="rounded-full bg-[#e8558d] px-3 py-1 text-white">Jurnal & Pengganti</span>
            <span className="rounded-full bg-white/80 px-3 py-1 text-[#4f429c]">Pusat Laporan</span>
          </div>
        </div>

        <div className="p-7 sm:p-8">
          <h2 className="text-xl font-extrabold text-navy-800">Masuk ke Akun</h2>
          <p className="mb-6 mt-1 text-sm text-[#787694]">Gunakan email dan password dari sekolah Anda.</p>
          <FormMasuk />
          <p className="mt-5 text-center text-xs text-[#9c9ab5]">Lupa password? Hubungi Admin sekolah.</p>
          <p className="mt-3 border-t border-[#f2f0fa] pt-3 text-center text-[11px] font-medium text-[#8b89a6]">
            Developed by <span className="font-bold text-brand-700">icangzakki</span>
          </p>
        </div>
      </div>
    </main>
  );
}
