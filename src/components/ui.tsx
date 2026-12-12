import Link from "next/link";
import { Ikon, type NamaIkon } from "./ikon";

// 4 warna kartu Overview khas template Pitch.io:
// kuning hangat, ungu tua, merah muda koral, dan lavender lembut.
const GAYA = {
  koral: {
    kartu: "bg-[#f6ce5c] text-[#231f3a]",
    sub: "text-[#4a3e16]",
    kotak: "bg-white/35",
    ikon: "rekap" as NamaIkon,
    tema: "terang" as const,
  },
  biru: {
    kartu: "bg-[#4f429c] text-white",
    sub: "text-white/80",
    kotak: "bg-white/15",
    ikon: "centang" as NamaIkon,
    tema: "gelap" as const,
  },
  ungu: {
    kartu: "bg-[#e8558d] text-white",
    sub: "text-white/85",
    kotak: "bg-white/20",
    ikon: "bintang" as NamaIkon,
    tema: "gelap" as const,
  },
  hijau: {
    kartu: "bg-[#d7cef5] text-[#241d4b]",
    sub: "text-[#4c4282]",
    kotak: "bg-white/45",
    ikon: "supervisi" as NamaIkon,
    tema: "terang" as const,
  },
} as const;

export function KartuStatistik({ angka, label, warna }: { angka: number | string; label: string; warna: keyof typeof GAYA }) {
  const g = GAYA[warna];
  return (
    <div className={`flex items-center gap-3.5 rounded-2xl p-4 shadow-[0_6px_18px_rgba(32,30,54,0.06)] transition hover:-translate-y-0.5 ${g.kartu}`}>
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${g.kotak}`} aria-hidden>
        <Ikon nama={g.ikon} tema={g.tema} className="size-6" />
      </span>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold leading-tight tracking-tight tabular-nums">{angka}</div>
        <div className={`mt-0.5 truncate text-xs font-medium ${g.sub}`}>{label}</div>
      </div>
    </div>
  );
}

export function JudulHalaman({ judul, deskripsi }: { judul: string; deskripsi?: string }) {
  return (
    <div className="mb-4">
      <h1 className="text-xl font-bold tracking-tight text-navy-800 sm:text-2xl">{judul}</h1>
      {deskripsi && <p className="mt-1 text-sm text-[#787694]">{deskripsi}</p>}
    </div>
  );
}

export function BannerSambutan({
  judul,
  deskripsi,
  ctaLabel,
  ctaHref,
}: {
  judul: string;
  deskripsi: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <section className="relative mb-6 overflow-hidden rounded-3xl bg-[#e5e0fa] px-6 py-6 text-navy-800 sm:px-8 sm:py-7">
      {/* Ornamen titik & lingkaran lembut khas Pitch.io */}
      <span className="pointer-events-none absolute right-48 top-5 size-2.5 rounded-full bg-brand-600/30" aria-hidden />
      <span className="pointer-events-none absolute right-14 top-12 size-3 rounded-full bg-white/75" aria-hidden />
      <span className="pointer-events-none absolute bottom-4 right-56 size-2 rounded-full bg-[#f5c954]" aria-hidden />

      {/* Ilustrasi kerja kuning-ungu bergaya Pitch.io */}
      <svg
        className="pointer-events-none absolute bottom-0 right-4 hidden h-36 w-56 sm:block"
        viewBox="0 0 220 140"
        fill="none"
        aria-hidden
      >
        {/* Kursi & siluet */}
        <rect x="64" y="54" width="60" height="58" rx="18" fill="#52439e" />
        {/* Rambut */}
        <path d="M98 18c-16 0-26 11-26 28 0 10 3 18 7 22h42c3-6 5-13 5-21 0-17-11-29-28-29Z" fill="#3a2d7c" />
        {/* Wajah & leher */}
        <circle cx="101" cy="39" r="13" fill="#ffcfba" />
        <rect x="97" y="49" width="8" height="10" rx="4" fill="#f2b89f" />
        {/* Kardigan kuning & baju putih */}
        <path d="M74 92c2-20 13-32 27-32s25 12 27 32H74Z" fill="#f6ce5c" />
        <path d="M95 60h12l-2 32h-8l-2-32Z" fill="#ffffff" />
        {/* Meja & laptop ungu */}
        <rect x="44" y="106" width="152" height="10" rx="5" fill="#c7bef0" />
        <path d="M126 106 138 66h52l-12 40h-52Z" fill="#5648a2" />
        <circle cx="158" cy="86" r="4" fill="#e5e0fa" />
        <rect x="104" y="101" width="38" height="5" rx="2.5" fill="#3a2d7c" />
        {/* Gelas kopi putih */}
        <rect x="82" y="92" width="13" height="14" rx="3" fill="#ffffff" />
        <path d="M95 95h3a2.5 2.5 0 0 1 0 5h-3" stroke="#ffffff" strokeWidth="2" />
      </svg>

      <div className="relative z-10 max-w-lg">
        <h2 className="text-2xl font-extrabold tracking-tight text-navy-800 sm:text-3xl">{judul}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#524e73]">{deskripsi}</p>
        {ctaLabel && ctaHref && (
          <Link href={ctaHref} className="tombol mt-4 min-h-10 rounded-xl px-5 text-xs sm:text-sm">
            {ctaLabel}
          </Link>
        )}
      </div>
    </section>
  );
}
