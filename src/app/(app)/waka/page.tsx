import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { BannerSambutan, KartuStatistik } from "@/components/ui";
import { BarProgres } from "@/components/lencana";
import { DaftarAntrean } from "@/components/daftar-antrean";
import { ambilBaris, namaSemester, persen, rekapPer, semesterTersedia } from "@/modules/perangkat-ajar/dashboard";

export const metadata = { title: "Dashboard Waka" };

export default async function DashboardWaka({ searchParams }: { searchParams: Promise<{ semester?: string; jurusan?: string }> }) {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const sp = await searchParams;
  const [semesters, jurusan] = await Promise.all([semesterTersedia(), db.jurusan.findMany({ orderBy: { nama: "asc" } })]);
  const semesterId = Number(sp.semester) || semesters.find((s) => s.aktif)?.id || semesters[0]?.id || null;
  const jurusanId = Number(sp.jurusan) || null;

  const baris = await ambilBaris({}, semesterId, jurusanId);
  const perJurusan = rekapPer(baris, (b) => [b.jurusanId, b.jurusanNama]);
  const perGuru = rekapPer(baris, (b) => [b.guruId, b.guruNama]);
  const belumMengumpulkan = perGuru.filter((g) => g.terkumpul < g.total);
  const antreanTelaah = baris.filter((b) => b.status === "DIAJUKAN" || b.status === "TELAAH_KAJUR");
  const antreanVerifikasi = baris.filter((b) => b.status === "VERIFIKASI_WAKA");
  const terkumpul = baris.filter((b) => b.status !== "BELUM" && b.status !== "REVISI").length;

  return (
    <>
      <BannerSambutan
        judul={`Halo, ${waka.nama}!`}
        deskripsi={`Kelengkapan perangkat ajar saat ini ${Math.round(persen(terkumpul, baris.length))}% dengan ${antreanVerifikasi.length} dokumen menunggu verifikasi Anda.`}
        ctaLabel="Buka Layar Hari Ini"
        ctaHref="/hari-ini"
      />
      <form className="kartu mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div><label className="label" htmlFor="semester">Semester</label>
          <select id="semester" name="semester" defaultValue={semesterId ?? ""} className="input">{semesters.map((s) => <option key={s.id} value={s.id}>{namaSemester(s)}</option>)}</select></div>
        <div><label className="label" htmlFor="jurusan">Jurusan</label>
          <select id="jurusan" name="jurusan" defaultValue={jurusanId ?? ""} className="input"><option value="">Semua jurusan</option>{jurusan.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}</select></div>
        <button className="tombol self-end">Terapkan</button>
      </form>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={`${Math.round(persen(terkumpul, baris.length))}%`} label="Kelengkapan (sudah diajukan)" warna="biru" />
        <KartuStatistik angka={belumMengumpulkan.length} label="Guru belum lengkap" warna="koral" />
        <KartuStatistik angka={antreanTelaah.length} label="Menunggu telaah Kajur" warna="hijau" />
        <KartuStatistik angka={antreanVerifikasi.length} label="Menunggu verifikasi Waka" warna="ungu" />
      </div>
      {baris.length === 0 && <p className="kartu mb-4 text-sm text-slate-500">Belum ada kewajiban dokumen. Tetapkan dokumen wajib di menu <b>Dokumen Wajib</b>.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Kelengkapan per jurusan</h2>
          <ul className="space-y-3">{perJurusan.map((r) => (
            <li key={r.kunci}><div className="mb-1 flex justify-between text-sm"><span>{r.nama}</span><span className="text-slate-500">{r.terkumpul}/{r.total} · sah {r.disahkan}</span></div><BarProgres persen={persen(r.terkumpul, r.total)} /></li>
          ))}</ul>
        </section>
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Kelengkapan per guru</h2>
          <ul className="max-h-80 space-y-3 overflow-y-auto">{perGuru.map((r) => (
            <li key={r.kunci}><div className="mb-1 flex justify-between text-sm"><span className="truncate">{r.nama}</span><span className="shrink-0 text-slate-500">{r.terkumpul}/{r.total}</span></div><BarProgres persen={persen(r.terkumpul, r.total)} warna="bg-emerald-500" /></li>
          ))}</ul>
        </section>
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Guru yang belum mengumpulkan lengkap ({belumMengumpulkan.length})</h2>
          {belumMengumpulkan.length === 0 ? <p className="text-sm text-slate-500">Semua guru sudah mengumpulkan.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">{belumMengumpulkan.map((g) => <li key={g.kunci} className="flex justify-between py-2"><span>{g.nama}</span><span className="text-rose-600">kurang {g.total - g.terkumpul}</span></li>)}</ul>
          )}
        </section>
        <section className="kartu">
          <h2 className="mb-1 font-semibold">Menunggu verifikasi Waka ({antreanVerifikasi.length})</h2>
          <DaftarAntrean baris={antreanVerifikasi} kosong="Tidak ada antrean verifikasi." />
          <h2 className="mb-1 mt-5 font-semibold">Menunggu telaah Kajur ({antreanTelaah.length})</h2>
          <DaftarAntrean baris={antreanTelaah} kosong="Tidak ada antrean telaah." />
        </section>
      </div>
    </>
  );
}
