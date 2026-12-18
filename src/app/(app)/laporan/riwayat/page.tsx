import Link from "next/link";
import { wajibPeran } from "@/server/session";
import { db } from "@/server/db";
import { JudulHalaman } from "@/components/ui";
import { bersihkanDrafKedaluwarsa, bolehUnduhLaporanTerbit, filterWhereLaporanTerbit } from "@/modules/laporan/mesin";
import { formatWaktuCetakWita } from "@/modules/laporan/penomoran";

export const metadata = { title: "Riwayat & Arsip Dokumen" };

const LABEL_STATUS_JOB: Record<string, string> = {
  MENUNGGU: "Menunggu",
  DIPROSES: "Diproses",
  SIAP: "Siap",
  GAGAL: "Gagal",
};

export default async function HalamanRiwayatLaporan() {
  const pengguna = await wajibPeran("KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU");
  await bersihkanDrafKedaluwarsa();
  const whereTerbit = filterWhereLaporanTerbit(pengguna);

  const [pekerjaanList, semuaTerbit] = await Promise.all([
    db.laporanPekerjaan.findMany({
      where: { dibuatOleh: pengguna.id },
      orderBy: { dibuatAt: "desc" },
      take: 30,
    }),
    whereTerbit
      ? db.laporanTerbit.findMany({
          where: whereTerbit,
          orderBy: { diterbitkanAt: "desc" },
          take: 80,
        })
      : Promise.resolve([]),
  ]);

  const terbitBerhak = semuaTerbit.filter((d) => bolehUnduhLaporanTerbit(pengguna, d));
  const sekarang = new Date();

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link href="/laporan" className="text-xs font-semibold text-brand-700 hover:underline">
          ← Kembali ke Pusat Laporan
        </Link>
      </div>
      <JudulHalaman
        judul="Riwayat & Arsip Dokumen"
        deskripsi="Unduh ulang dokumen terbit resmi yang sesuai kewenangan Anda atau pantau status dokumen draf yang baru dibuat."
      />

      <div className="space-y-6">
        <section className="kartu space-y-3">
          <h2 className="text-base font-bold text-navy-800">Arsip Dokumen Resmi (Terbit)</h2>
          <p className="text-xs text-[#6b6887]">
            Dokumen terbit bersifat tetap (dibekukan saat diterbitkan) dan diberi nomor surat resmi. Versi lama tetap tersimpan dengan penanda &ldquo;Digantikan&rdquo;.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#ebe8f6] text-xs uppercase text-[#68668a]">
                  <th className="py-2 pr-3">Nomor Resmi</th>
                  <th className="py-2 pr-3">Judul &amp; Kode</th>
                  <th className="py-2 pr-3">Revisi</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Tanggal Terbit</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f0fa]">
                {terbitBerhak.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-xs text-[#68668a]">
                      Belum ada dokumen terbit yang dapat diakses.
                    </td>
                  </tr>
                ) : (
                  terbitBerhak.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs font-bold text-navy-800">{d.nomorResmi}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-navy-800">{d.judul}</div>
                        <div className="text-xs text-[#68668a]">{d.kodeLaporan}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs">v{d.versiRevisi}</td>
                      <td className="py-2.5 pr-3">
                        {d.status === "AKTIF" ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Aktif</span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Digantikan</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-[#6b6887]">{formatWaktuCetakWita(d.diterbitkanAt)}</td>
                      <td className="py-2.5 text-right">
                        <a href={`/api/laporan/terbit/${d.id}/pdf`} className="tombol-sekunder min-h-8 px-3 text-xs">
                          Unduh PDF
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="kartu space-y-3">
          <h2 className="text-base font-bold text-navy-800">Riwayat Pembuatan Dokumen Saya</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#ebe8f6] text-xs uppercase text-[#68668a]">
                  <th className="py-2 pr-3">Waktu</th>
                  <th className="py-2 pr-3">Laporan</th>
                  <th className="py-2 pr-3">Mode &amp; Format</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f0fa]">
                {pekerjaanList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-xs text-[#68668a]">
                      Belum ada riwayat pembuatan dokumen.
                    </td>
                  </tr>
                ) : (
                  pekerjaanList.map((p) => {
                    const kedaluwarsa = Boolean(p.kedaluwarsaAt && p.kedaluwarsaAt < sekarang);
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 text-xs text-[#6b6887]">{formatWaktuCetakWita(p.dibuatAt)}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-navy-800">{p.kodeLaporan}</div>
                          {p.galat && <div className="text-xs text-rose-600">{p.galat}</div>}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          {p.mode} · {p.format}
                        </td>
                        <td className="py-2.5 pr-3 text-xs font-semibold">{LABEL_STATUS_JOB[p.status] ?? p.status}</td>
                        <td className="py-2.5 text-right">
                          {p.status === "SIAP" && p.laporanTerbitId ? (
                            <a href={`/api/laporan/terbit/${p.laporanTerbitId}/pdf`} className="tombol-sekunder min-h-8 px-3 text-xs">
                              Unduh Resmi
                            </a>
                          ) : p.status === "SIAP" && p.kunciBerkas && !kedaluwarsa ? (
                            <a href={`/api/laporan/pekerjaan/${p.id}/unduh`} className="tombol-sekunder min-h-8 px-3 text-xs">
                              Unduh {p.format}
                            </a>
                          ) : kedaluwarsa ? (
                            <span className="text-xs text-[#68668a]">Kedaluwarsa</span>
                          ) : (
                            <span className="text-xs text-[#68668a]">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
