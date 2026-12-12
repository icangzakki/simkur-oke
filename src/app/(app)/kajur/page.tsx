import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { cakupanKewajiban } from "@/modules/perangkat-ajar/akses";
import { ambilBaris, persen, rekapPer } from "@/modules/perangkat-ajar/dashboard";
import { BannerSambutan, KartuStatistik } from "@/components/ui";
import { BarProgres } from "@/components/lencana";
import { DaftarAntrean } from "@/components/daftar-antrean";

export const metadata = { title: "Dashboard Kajur" };

export default async function DashboardKajur() {
  const pengguna = await wajibPeran("KAJUR");
  const semester = await db.semester.findFirst({ where: { aktif: true } });
  // Cakupan Kajur dihitung dari jurusannya saja (bukan gabungan peran Guru-nya).
  const cakupan = cakupanKewajiban({ id: pengguna.id, peran: ["KAJUR"], jurusanKajur: pengguna.jurusanKajur });
  const baris = cakupan ? await ambilBaris(cakupan, semester?.id ?? null) : [];
  const perGuru = rekapPer(baris, (b) => [b.guruId, b.guruNama]);
  const antrean = baris.filter((b) => (b.status === "DIAJUKAN" || b.status === "TELAAH_KAJUR") && b.guruId !== pengguna.id);
  const terkumpul = baris.filter((b) => b.status !== "BELUM" && b.status !== "REVISI").length;
  const direvisi = baris.filter((b) => b.status === "REVISI").length;

  return (
    <>
      <BannerSambutan
        judul={`Halo, ${pengguna.nama}!`}
        deskripsi={`Ada ${antrean.length} dokumen perangkat ajar menunggu telaah di program keahlian Anda.`}
        ctaLabel="Buka Supervisi Jurusan"
        ctaHref="/kajur/supervisi"
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={`${Math.round(persen(terkumpul, baris.length))}%`} label="Kelengkapan jurusan" warna="biru" />
        <KartuStatistik angka={antrean.length} label="Antrean telaah" warna="koral" />
        <KartuStatistik angka={direvisi} label="Sedang revisi" warna="hijau" />
        <KartuStatistik angka={perGuru.length} label="Guru" warna="ungu" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-1 font-semibold">Antrean telaah ({antrean.length})</h2>
          <DaftarAntrean baris={antrean} kosong="Tidak ada dokumen yang menunggu telaah." />
        </section>
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Kelengkapan per guru</h2>
          <ul className="space-y-3">{perGuru.map((g) => (
            <li key={g.kunci}><div className="mb-1 flex justify-between text-sm"><span className="truncate">{g.nama}</span><span className="text-slate-500">{g.terkumpul}/{g.total}</span></div><BarProgres persen={persen(g.terkumpul, g.total)} /></li>
          ))}</ul>
        </section>
      </div>
    </>
  );
}
