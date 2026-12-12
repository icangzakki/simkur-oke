import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { BarProgres } from "@/components/lencana";
import { namaSemester, persen, semesterTersedia } from "@/modules/perangkat-ajar/dashboard";
import { fmtTanggalWita, LABEL_STATUS_RTL, rtlTerlambat, WARNA_STATUS_RTL } from "@/modules/supervisi/status";

export const metadata = { title: "Dashboard Supervisi Waka" };

export default async function DashboardSupervisiWaka({ searchParams }: { searchParams: Promise<{ semester?: string; jurusan?: string }> }) {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const sp = await searchParams;
  const [semesters, jurusan] = await Promise.all([semesterTersedia(), db.jurusan.findMany({ orderBy: { nama: "asc" } })]);
  const semesterId = Number(sp.semester) || semesters.find((s) => s.aktif)?.id || semesters[0]?.id || null;
  const jurusanId = Number(sp.jurusan) || null;

  const [supervisi, semuaGuru, rtlList] = semesterId
    ? await Promise.all([
        db.supervisi.findMany({
          where: {
            semesterId,
            status: { not: "DIBATALKAN" },
            ...(jurusanId ? { jurusanId } : {}),
            // Waka tidak memantau supervisi yang ia sendiri subjeknya di dashboard pemantauan
            NOT: { subjekId: waka.id, status: "DRAF" },
          },
          include: {
            jenis: true,
            subjek: { select: { id: true, nama: true } },
            penilai: { select: { nama: true } },
            jurusan: true,
            hasil: true,
          },
          orderBy: { mulai: "desc" },
        }),
        db.guru.findMany({
          where: {
            pengguna: { aktif: true },
            ...(jurusanId ? { OR: [{ jurusanIndukId: jurusanId }, { pengampu: { some: { semesterId, rombel: { jurusanId } } } }] } : {}),
          },
          include: { pengguna: { select: { id: true, nama: true } }, jurusanInduk: true },
          orderBy: { pengguna: { nama: "asc" } },
        }),
        db.supervisiRtl.findMany({
          where: {
            supervisi: { semesterId, ...(jurusanId ? { jurusanId } : {}), status: "TERKUNCI" },
            status: { in: ["DIRENCANAKAN", "BERJALAN"] },
          },
          include: { supervisi: { select: { id: true, subjek: { select: { nama: true } }, jurusan: { select: { kode: true } } } } },
          orderBy: { tenggat: "asc" },
        }),
      ])
    : [[], [], []];

  const terjadwal = supervisi.filter((s) => s.status === "DIJADWALKAN" || s.status === "DRAF");
  const terlaksana = supervisi.filter((s) => s.status === "TERKUNCI");
  const sudahDisupervisiIds = new Set(terlaksana.filter((s) => s.peranSubjek === "GURU").map((s) => s.subjekId));
  const guruBelum = semuaGuru.filter((g) => !sudahDisupervisiIds.has(g.penggunaId));
  const rtlLewat = rtlList.filter((r) => rtlTerlambat(r.status, r.tenggat));

  // Rekap per jurusan
  const rekapJurusan = jurusan
    .filter((j) => !jurusanId || j.id === jurusanId)
    .map((j) => {
      const item = supervisi.filter((s) => s.jurusanId === j.id);
      const selesai = item.filter((s) => s.status === "TERKUNCI").length;
      const jadwal = item.filter((s) => s.status === "DIJADWALKAN" || s.status === "DRAF").length;
      return { id: j.id, nama: j.nama, total: item.length, selesai, jadwal };
    });

  // Distribusi kategori hasil (agregat saja)
  const kategoriHitung = new Map<string, number>();
  for (const s of terlaksana) {
    const k = s.hasil?.kategori ?? "Lainnya";
    kategoriHitung.set(k, (kategoriHitung.get(k) ?? 0) + 1);
  }

  return (
    <>
      <JudulHalaman judul="Dashboard Supervisi — Waka Kurikulum" deskripsi="Pemantauan pelaksanaan supervisi, distribusi kategori agregat, dan tindak lanjut." />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/supervisi/jadwal" className="tombol"><Ikon nama="jadwal" className="size-4" /> Kelola Jadwal</Link>
        <Link href="/waka/supervisi/instrumen" className="tombol-sekunder"><Ikon nama="dokumen" className="size-4" /> Instrumen</Link>
        <Link href="/waka/supervisi/pengaturan" className="tombol-sekunder"><Ikon nama="pengaturan" className="size-4" /> Pengaturan</Link>
      </div>

      <form className="kartu mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label className="label" htmlFor="semester">Semester</label>
          <select id="semester" name="semester" defaultValue={semesterId ?? ""} className="input">
            {semesters.map((s) => <option key={s.id} value={s.id}>{namaSemester(s)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="jurusan">Jurusan</label>
          <select id="jurusan" name="jurusan" defaultValue={jurusanId ?? ""} className="input">
            <option value="">Semua jurusan</option>
            {jurusan.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
          </select>
        </div>
        <button className="tombol self-end">Terapkan</button>
      </form>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={terjadwal.length} label="Terjadwal / draf" warna="biru" />
        <KartuStatistik angka={terlaksana.length} label="Terlaksana (terkunci)" warna="hijau" />
        <KartuStatistik angka={guruBelum.length} label="Guru belum disupervisi" warna="koral" />
        <KartuStatistik angka={rtlLewat.length} label="RTL melewati tenggat" warna="ungu" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Pelaksanaan per jurusan</h2>
          <ul className="space-y-3">
            {rekapJurusan.map((r) => (
              <li key={r.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{r.nama}</span>
                  <span className="text-slate-500">selesai {r.selesai} · terjadwal {r.jadwal}</span>
                </div>
                <BarProgres persen={persen(r.selesai, r.total)} warna="bg-emerald-500" />
              </li>
            ))}
          </ul>
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Distribusi kategori hasil (agregat)</h2>
          {terlaksana.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada supervisi terkunci pada filter ini.</p>
          ) : (
            <ul className="space-y-3">
              {[...kategoriHitung.entries()].map(([kat, n]) => (
                <li key={kat}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{kat}</span>
                    <span className="text-slate-500">{n} supervisi</span>
                  </div>
                  <BarProgres persen={persen(n, terlaksana.length)} warna="bg-brand-500" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-2 font-semibold">Guru belum disupervisi semester ini ({guruBelum.length})</h2>
          {guruBelum.length === 0 ? (
            <p className="text-sm text-slate-500">Seluruh guru sudah disupervisi.</p>
          ) : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-sm">
              {guruBelum.map((g) => (
                <li key={g.penggunaId} className="flex justify-between py-2">
                  <span>{g.pengguna.nama}</span>
                  <span className="text-xs text-slate-500">{g.jurusanInduk?.kode ?? "-"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-2 font-semibold text-rose-700">Tindak lanjut (RTL) melewati tenggat ({rtlLewat.length})</h2>
          {rtlLewat.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada tindak lanjut yang melewati tenggat.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {rtlLewat.map((r) => (
                <li key={r.id} className="py-2">
                  <Link href={`/supervisi/${r.supervisi.id}`} className="font-medium text-brand-700 hover:underline">
                    {r.supervisi.subjek.nama} ({r.supervisi.jurusan?.kode ?? "-"})
                  </Link>
                  <p className="text-xs text-slate-600">{r.uraian}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${WARNA_STATUS_RTL[r.status]}`}>{LABEL_STATUS_RTL[r.status]}</span>
                    <span className="text-rose-600">Tenggat: {fmtTanggalWita(r.tenggat)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="kartu mt-4">
        <h2 className="mb-3 font-semibold">Hasil supervisi terkunci ({terlaksana.length})</h2>
        {terlaksana.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada hasil supervisi terkunci.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead><tr><th>Tanggal</th><th>Subjek</th><th>Jenis</th><th>Penilai</th><th>Skor</th><th>Kategori</th><th /></tr></thead>
              <tbody>
                {terlaksana.map((s) => (
                  <tr key={s.id}>
                    <td>{fmtTanggalWita(s.mulai)}</td>
                    <td className="font-medium">{s.subjek.nama}</td>
                    <td>{s.jenis.nama}</td>
                    <td>{s.penilai.nama}</td>
                    <td className="tabular-nums">{s.hasil?.skorAkhir ? Number(s.hasil.skorAkhir).toFixed(2) : "-"}</td>
                    <td>{s.hasil?.kategori ?? "-"}</td>
                    <td><Link href={`/supervisi/${s.id}`} className="font-semibold text-brand-600">Detail / Catatan</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
