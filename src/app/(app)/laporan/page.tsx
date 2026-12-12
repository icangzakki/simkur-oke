import Link from "next/link";
import { wajibPeran } from "@/server/session";
import { db } from "@/server/db";
import { BannerSambutan, JudulHalaman, KartuStatistik } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { daftarLaporanUntukPengguna } from "@/modules/laporan/registry";
import { LABEL_MODUL, type ModulLaporan } from "@/modules/laporan/tipe";
import { bolehUnduhLaporanTerbit, filterWhereLaporanTerbit } from "@/modules/laporan/mesin";

export const metadata = { title: "Pusat Laporan & Cetak" };

const URUTAN_MODUL: ModulLaporan[] = ["PERANGKAT_AJAR", "SUPERVISI", "JURNAL", "PIMPINAN"];

export default async function HalamanPusatLaporan() {
  const pengguna = await wajibPeran("KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU");
  const daftar = daftarLaporanUntukPengguna(pengguna);
  const adalahWaka = pengguna.peran.includes("WAKA_KURIKULUM");
  const whereTerbit = filterWhereLaporanTerbit(pengguna);

  const [pekerjaanSaya, terbitList] = await Promise.all([
    db.laporanPekerjaan.count({ where: { dibuatOleh: pengguna.id } }),
    whereTerbit
      ? db.laporanTerbit.findMany({
          where: { AND: [{ status: "AKTIF" }, whereTerbit] },
          select: { id: true, kodeLaporan: true, cakupanJurusanId: true, cakupanGuruId: true, memuatUraianSensitif: true },
        })
      : Promise.resolve([]),
  ]);
  const jumlahTerbitAktif = terbitList.filter((d) => bolehUnduhLaporanTerbit(pengguna, d)).length;

  return (
    <>
      <BannerSambutan
        judul="Pusat Laporan & Cetak"
        deskripsi="Hasilkan dokumen resmi siap cetak (PDF) atau data olahan (Excel) langsung dari data Perangkat Ajar, Supervisi, dan Jurnal sesuai hak akses Anda."
        ctaLabel="Lihat Riwayat & Arsip"
        ctaHref="/laporan/riwayat"
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KartuStatistik angka={daftar.length} label="Laporan Tersedia" warna="biru" />
        <KartuStatistik angka={jumlahTerbitAktif} label="Dokumen Terbit Aktif" warna="hijau" />
        <KartuStatistik angka={pekerjaanSaya} label="Riwayat Cetak Saya" warna="koral" />
        <KartuStatistik angka={adalahWaka ? "Resmi" : "Draf"} label={adalahWaka ? "Bisa Terbitkan PDF" : "Mode Akses"} warna="ungu" />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <JudulHalaman judul="Katalog Laporan" deskripsi="Pilih jenis laporan di bawah ini untuk mengatur filter, pratinjau, cetak, atau mengunduh." />
        <div className="flex flex-wrap gap-2">
          <Link href="/laporan/riwayat" className="tombol-sekunder">
            <Ikon nama="folder" className="size-4" />
            Riwayat &amp; Arsip
          </Link>
          {adalahWaka && (
            <Link href="/waka/laporan/pengaturan" className="tombol">
              <Ikon nama="slider" tema="gelap" className="size-4" />
              Pengaturan Kop &amp; TTD
            </Link>
          )}
        </div>
      </div>

      <div className="space-y-6">
        {URUTAN_MODUL.map((mod) => {
          const item = daftar.filter((l) => l.modul === mod);
          if (item.length === 0) return null;
          return (
            <section key={mod} className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-brand-700">{LABEL_MODUL[mod]}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {item.map((lap) => (
                  <Link
                    key={lap.kode}
                    href={`/laporan/${lap.kode}`}
                    className="kartu group flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-brand-300"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">
                          #{lap.nomorUrutKatalog} · {lap.kode}
                        </span>
                        <div className="flex gap-1">
                          {lap.formatDidukung.map((fmt) => (
                            <span
                              key={fmt}
                              className="rounded-md border border-[#e3e0f2] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#5a5678]"
                            >
                              {fmt}
                            </span>
                          ))}
                        </div>
                      </div>
                      <h3 className="text-base font-bold text-navy-800 group-hover:text-brand-700">{lap.nama}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#6b6887]">{lap.deskripsi}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#f0eef8] pt-3 text-xs font-semibold text-brand-700">
                      <span>{lap.orientasiDefault === "LANDSCAPE" ? "Lanskap" : "Potret"}</span>
                      <span>Buka Laporan →</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
