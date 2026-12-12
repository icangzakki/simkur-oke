import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { ambilBaris, persen, rekapPer } from "@/modules/perangkat-ajar/dashboard";
import { BannerSambutan, KartuStatistik } from "@/components/ui";
import { BarProgres } from "@/components/lencana";
import { sahkanMassal } from "./actions";
import { DaftarPengesahan } from "./daftar-pengesahan";

export const metadata = { title: "Dashboard Kepala Sekolah" };

export default async function DashboardKepsek() {
  const pengguna = await wajibPeran("KEPSEK");
  const semester = await db.semester.findFirst({ where: { aktif: true } });
  const baris = await ambilBaris({}, semester?.id ?? null);
  const perJurusan = rekapPer(baris, (b) => [b.jurusanId, b.jurusanNama]);
  const antrean = baris.filter((b) => b.status === "MENUNGGU_PENGESAHAN" && b.guruId !== pengguna.id);
  const disahkan = baris.filter((b) => b.status === "DISAHKAN").length;
  const terkumpul = baris.filter((b) => b.status !== "BELUM" && b.status !== "REVISI").length;

  const items = antrean.map((b) => ({
    id: b.id, jenis: b.jenis, mapel: b.mapel, guruNama: b.guruNama, rombel: b.rombel,
    tenggat: b.tenggat.toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Makassar" }),
  }));

  return (
    <>
      <BannerSambutan
        judul={`Halo, ${pengguna.nama}!`}
        deskripsi={`Terdapat ${antrean.length} dokumen perangkat ajar menunggu pengesahan akhir dan ${disahkan} dokumen sudah disahkan.`}
        ctaLabel="Supervisi Waka & Kajur"
        ctaHref="/kepsek/supervisi"
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={antrean.length} label="Menunggu pengesahan" warna="ungu" />
        <KartuStatistik angka={disahkan} label="Disahkan" warna="hijau" />
        <KartuStatistik angka={`${Math.round(persen(terkumpul, baris.length))}%`} label="Kelengkapan sekolah" warna="biru" />
        <KartuStatistik angka={baris.length} label="Total kewajiban" warna="koral" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-2 font-semibold">Menunggu pengesahan ({antrean.length})</h2>
          <DaftarPengesahan items={items} aksi={sahkanMassal} />
        </section>
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Per jurusan</h2>
          <ul className="space-y-3">{perJurusan.map((r) => (
            <li key={r.kunci}><div className="mb-1 flex justify-between text-sm"><span>{r.nama}</span><span className="text-slate-500">sah {r.disahkan}/{r.total}</span></div><BarProgres persen={persen(r.disahkan, r.total)} warna="bg-emerald-500" /></li>
          ))}</ul>
        </section>
      </div>
    </>
  );
}
