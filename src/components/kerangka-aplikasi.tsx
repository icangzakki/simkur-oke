"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Ikon, type NamaIkon } from "./ikon";

type Menu = { href: string; label: string; ikon: NamaIkon };

export function KerangkaAplikasi({
  menu, nama, peran, semesterLabel, tanggalLengkap, aksiUtama, keluar, children,
}: {
  menu: Menu[];
  nama: string;
  peran: string;
  semesterLabel: string;
  tanggalLengkap: string;
  aksiUtama: { label: string; href: string };
  keluar: () => Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [terbuka, setTerbuka] = useState(false);

  // Drawer mobile dapat ditutup dengan tombol Escape (aksesibilitas keyboard).
  useEffect(() => {
    if (!terbuka) return;
    const tutupDenganEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTerbuka(false);
    };
    window.addEventListener("keydown", tutupDenganEscape);
    return () => window.removeEventListener("keydown", tutupDenganEscape);
  }, [terbuka]);
  const inisial = nama.split(" ").slice(0, 2).map((s) => s[0]).join("").toUpperCase();
  const menuAktif = menu.find((m) => pathname === m.href || (m.href.split("/").length > 2 && pathname.startsWith(m.href)));

  const isiSidebar = (
    <div className="flex h-full flex-col justify-between p-4 sm:p-5">
      <div>
        {/* Brand bergaya Pitch.io */}
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-1 py-1">
          <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-black text-white shadow-sm">
            S
          </span>
          <span className="text-lg font-extrabold tracking-tight text-navy-800">
            SIMKUR<span className="text-brand-600">.smk</span>
          </span>
        </Link>

        {/* Kartu tombol aksi cepat (+) seperti "Create New Pitch +" */}
        <Link
          href={aksiUtama.href}
          onClick={() => setTerbuka(false)}
          className="mb-6 flex items-center justify-between gap-2 rounded-2xl bg-[#f7f6fc] px-4 py-3 ring-1 ring-[#eceaf8] transition hover:bg-[#efecfb]"
        >
          <span className="text-xs font-bold leading-snug text-navy-800">{aksiUtama.label}</span>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-lg font-bold leading-none text-white shadow-sm">
            +
          </span>
        </Link>

        {/* Navigasi bersih di atas latar putih — ikon filled-outline tampil tajam tanpa kotak */}
        <nav aria-label="Menu utama" className="flex flex-col gap-1">
          {menu.map((m) => {
            const aktif = pathname === m.href || (m.href.split("/").length > 2 && pathname.startsWith(m.href));
            return (
              <Link
                key={m.href}
                href={m.href}
                onClick={() => setTerbuka(false)}
                aria-current={aktif ? "page" : undefined}
                className={`flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                  aktif
                    ? "bg-[#f3f0fc] font-bold text-brand-600"
                    : "font-medium text-[#6c6a85] hover:bg-[#f8f7fd] hover:text-navy-800"
                }`}
              >
                <Ikon nama={m.ikon} tema="terang" className="size-5 shrink-0" />
                <span className="truncate">{m.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Kartu bawah sidebar bergaya Pitch.io */}
      <div className="mt-6 rounded-2xl bg-[#f8f7fd] p-4 text-center ring-1 ring-[#efedf8]">
        <div className="mx-auto mb-2 grid size-11 place-items-center rounded-2xl bg-white shadow-xs">
          <Ikon nama="jadwal" tema="terang" className="size-6" />
        </div>
        <p className="text-xs font-bold text-navy-800">{semesterLabel}</p>
        <p className="mt-0.5 text-[11px] text-[#68668a]">Kurikulum Merdeka · WITA</p>
        <Link
          href="/ganti-password"
          onClick={() => setTerbuka(false)}
          className="mt-3 inline-flex min-h-9 w-full items-center justify-center rounded-xl bg-brand-600 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-700"
        >
          Ganti Password
        </Link>
        <p className="mt-3 text-[10px] font-medium text-[#68668a]">
          Developed by <span className="font-bold text-brand-700">icangzakki</span>
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[15.5rem_1fr]">
      {/* Sidebar kiri putih bersih */}
      <aside className="hidden border-r border-[#f0eff7] bg-white lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto">
        {isiSidebar}
      </aside>

      {/* Drawer mobile */}
      {terbuka && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-[#151326]/40 backdrop-blur-[1px]" aria-label="Tutup menu" onClick={() => setTerbuka(false)} />
          <aside className="relative h-full w-72 max-w-[85vw] overflow-y-auto bg-white shadow-2xl">
            {isiSidebar}
          </aside>
        </div>
      )}

      {/* Kolom konten utama lebar & lapang */}
      <div className="flex min-w-0 flex-col bg-white">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[#f3f2fa] bg-white/95 px-4 backdrop-blur-md sm:h-[4.5rem] sm:px-8">
          <button
            type="button"
            className="grid size-10 place-items-center rounded-xl bg-[#f7f6fc] text-brand-600 ring-1 ring-[#eceaf8] hover:bg-[#efecfb] lg:hidden"
            aria-label="Buka menu"
            aria-expanded={terbuka}
            onClick={() => setTerbuka((v) => !v)}
          >
            ☰
          </button>

          <div className="min-w-0">
            <div className="truncate text-base font-extrabold text-navy-800 sm:text-lg">
              {menuAktif?.label ?? "Dashboard"}
            </div>
            <div className="hidden text-xs text-[#68668a] sm:block">{tanggalLengkap} · WITA</div>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <span
              className="grid size-9 place-items-center rounded-xl bg-[#dcd4f7] text-xs font-extrabold text-brand-700"
              aria-hidden
            >
              {inisial}
            </span>
            <div className="hidden leading-tight sm:block">
              <div className="text-sm font-semibold text-navy-800">{nama}</div>
              <div className="text-[11px] text-[#68668a]">{peran}</div>
            </div>
            <form action={keluar}>
              <button className="min-h-9 rounded-xl bg-[#f7f6fc] px-3 text-xs font-semibold text-[#5e5c78] transition hover:bg-[#fee9f1] hover:text-[#b02458]">
                Keluar
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-8 sm:py-6">{children}</main>
        <footer className="border-t border-[#f3f2fa] px-4 py-3 text-center text-[11px] text-[#68668a] sm:px-8">
          SIMKUR SMK · Developed by <span className="font-semibold text-brand-700">icangzakki</span>
        </footer>
      </div>
    </div>
  );
}
