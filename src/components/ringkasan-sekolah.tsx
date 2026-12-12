import { db } from "@/server/db";
import { JudulHalaman, KartuStatistik } from "@/components/ui";

export async function RingkasanSekolah({ judul }: { judul: string }) {
  const [jurusan, guru, rombel, pengampu] = await Promise.all([
    db.jurusan.findMany({ orderBy: { kode: "asc" }, include: { _count: { select: { rombel: true } } } }),
    db.guru.count(),
    db.rombel.count({ where: { tahunAjaran: { aktif: true } } }),
    db.pengampu.count({ where: { semester: { aktif: true } } }),
  ]);
  return (
    <>
      <JudulHalaman judul={judul} deskripsi="Ringkasan data master sekolah." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={jurusan.length} label="Jurusan" warna="biru" />
        <KartuStatistik angka={guru} label="Guru" warna="koral" />
        <KartuStatistik angka={rombel} label="Rombel aktif" warna="hijau" />
        <KartuStatistik angka={pengampu} label="Pengampuan semester ini" warna="ungu" />
      </div>
      <section className="kartu">
        <h2 className="mb-2 font-semibold">Jurusan</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {jurusan.map((j) => <li key={j.id} className="flex justify-between py-2"><span>{j.nama}</span><span className="text-slate-500">{j._count.rombel} rombel</span></li>)}
        </ul>
        <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">Dashboard kelengkapan dokumen akan tersedia di tahap Modul Perangkat Ajar.</p>
      </section>
    </>
  );
}
