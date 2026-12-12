import Link from "next/link";
import { db } from "@/server/db";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { BarProgres } from "@/components/lencana";
import { bulanIniWita, dateKeYmd, formatTanggalSingkat, geserHari, rentangBulan, tanggalWita, ymdKeDate } from "@/lib/wita";
import { namaSemester, persen, semesterTersedia } from "@/modules/perangkat-ajar/dashboard";
import { hitungRekapJurnal } from "@/modules/jurnal/rekap";
import { LABEL_KATEGORI_BERHALANGAN } from "@/modules/jurnal/status";
import type { KategoriBerhalangan } from "@prisma/client";

export async function DashboardRekapSekolah({
  judul, deskripsi, sp, tampilPintasanWaka,
}: {
  judul: string;
  deskripsi: string;
  sp: { mode?: string; bulan?: string; semester?: string; jurusan?: string };
  tampilPintasanWaka: boolean;
}) {
  const [semesters, jurusan] = await Promise.all([semesterTersedia(), db.jurusan.findMany({ orderBy: { nama: "asc" } })]);
  const semester = semesters.find((s) => s.id === Number(sp.semester)) ?? semesters.find((s) => s.aktif) ?? semesters[0];
  const jurusanId = Number(sp.jurusan) || null;
  const mode = sp.mode === "harian" || sp.mode === "pekanan" ? sp.mode : "bulanan";
  const bulan = sp.bulan && /^\d{4}-\d{2}$/.test(sp.bulan) ? sp.bulan : bulanIniWita();

  if (!semester) return <><JudulHalaman judul={judul} /><p className="kartu text-sm">Belum ada semester aktif.</p></>;

  const hariIni = tanggalWita();
  const { mulai, selesai } =
    mode === "harian"
      ? { mulai: hariIni, selesai: hariIni }
      : mode === "pekanan"
        ? { mulai: geserHari(hariIni, -6), selesai: hariIni }
        : (() => { const r = rentangBulan(bulan); return { mulai: r.awal, selesai: r.akhir }; })();

  const [rekap, jurnalTerbaru] = await Promise.all([
    hitungRekapJurnal({ semesterId: semester.id, mulai, selesai, jurusanIds: jurusanId ? [jurusanId] : undefined }),
    db.jurnal.findMany({
      where: {
        tanggal: { gte: ymdKeDate(mulai), lte: ymdKeDate(selesai) },
        status: "TERKIRIM",
        ...(jurusanId ? { jadwalSlot: { rombel: { jurusanId } } } : {}),
      },
      include: {
        jadwalSlot: { include: { mapel: true, rombel: true } },
        guruPengisi: { include: { pengguna: { select: { nama: true } } } },
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      take: 25,
    }),
  ]);

  const terisi = rekap.terlaksana + rekap.tidakTerlaksana;
  const guruBelumIsi = rekap.perGuru.filter((g) => g.belumDiisi > 0);
  const rekapPengganti = [...rekap.perGuru].filter((g) => g.jamPengganti > 0).sort((a, b) => b.jamPengganti - a.jamPengganti);
  const totalAbsen = Object.values(rekap.trenKetidakhadiran).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4">
      <JudulHalaman judul={judul} deskripsi={deskripsi} />

      {tampilPintasanWaka && (
        <div className="flex flex-wrap gap-2">
          <Link href="/hari-ini" className="tombol"><Ikon nama="piket" className="size-4" /> Layar Hari Ini & Pengganti</Link>
          <Link href="/waka/jurnal/jadwal" className="tombol-sekunder"><Ikon nama="jadwal" className="size-4" /> Impor Jadwal</Link>
          <Link href="/waka/jurnal/kalender" className="tombol-sekunder"><Ikon nama="jam" className="size-4" /> Kalender</Link>
          <Link href="/waka/jurnal/piket" className="tombol-sekunder"><Ikon nama="bintang" className="size-4" /> Jadwal Piket</Link>
          <Link href="/waka/jurnal/pengaturan" className="tombol-sekunder"><Ikon nama="slider" className="size-4" /> Pengaturan</Link>
        </div>
      )}

      <form className="kartu grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label htmlFor="mode" className="label">Rentang</label>
          <select id="mode" name="mode" defaultValue={mode} className="input">
            <option value="bulanan">Bulanan</option>
            <option value="pekanan">7 Hari Terakhir</option>
            <option value="harian">Hari Ini</option>
          </select>
        </div>
        <div>
          <label htmlFor="bulan" className="label">Bulan (mode bulanan)</label>
          <input id="bulan" name="bulan" type="month" defaultValue={bulan} className="input" />
        </div>
        <div>
          <label htmlFor="semester" className="label">Semester</label>
          <select id="semester" name="semester" defaultValue={semester.id} className="input">
            {semesters.map((s) => <option key={s.id} value={s.id}>{namaSemester(s)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="jurusan" className="label">Jurusan</label>
          <select id="jurusan" name="jurusan" defaultValue={jurusanId ?? ""} className="input">
            <option value="">Semua jurusan</option>
            {jurusan.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
          </select>
        </div>
        <button className="tombol self-end">Terapkan</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={`${Math.round(persen(terisi, rekap.totalTerjadwal))}%`} label={`Kepatuhan (${rekap.hariEfektif} hr efektif)`} warna="biru" />
        <KartuStatistik angka={rekap.belumDiisi} label="Jam belum diisi" warna="koral" />
        <KartuStatistik angka={rekap.totalJamPengganti} label="Jam pengganti terlaksana" warna="hijau" />
        <KartuStatistik angka={rekap.kelasTanpaPengganti} label="Kelas tanpa pengganti" warna="ungu" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Guru dengan jurnal belum diisi ({guruBelumIsi.length})</h2>
          {guruBelumIsi.length === 0 ? (
            <p className="text-sm text-slate-500">Semua guru patuh mengisi jurnal pada periode ini.</p>
          ) : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-sm">
              {guruBelumIsi.map((g) => (
                <li key={g.guruId} className="flex justify-between py-2">
                  <span>{g.nama} {g.jurusanKode ? `(${g.jurusanKode})` : ""}</span>
                  <span className="font-semibold text-rose-600">{g.belumDiisi} jam</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Tren ketidakhadiran agregat ({totalAbsen} jam)</h2>
          {totalAbsen === 0 ? (
            <p className="text-sm text-slate-500">Belum ada ketidakhadiran tercatat pada periode ini.</p>
          ) : (
            <ul className="space-y-3">
              {(Object.keys(rekap.trenKetidakhadiran) as KategoriBerhalangan[]).map((k) => {
                const n = rekap.trenKetidakhadiran[k];
                return (
                  <li key={k}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{LABEL_KATEGORI_BERHALANGAN[k]}</span>
                      <span className="text-slate-500">{n} jam</span>
                    </div>
                    <BarProgres persen={persen(n, totalAbsen)} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Rekap jam pengganti per guru</h2>
          {rekapPengganti.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada jam pengganti pada periode ini.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {rekapPengganti.map((g) => (
                <li key={g.guruId} className="flex justify-between py-2">
                  <span>{g.nama}</span>
                  <span className="font-semibold text-emerald-700">{g.jamPengganti} jam</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Jurnal terkirim terbaru ({jurnalTerbaru.length})</h2>
          {jurnalTerbaru.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada jurnal terkirim pada periode ini.</p>
          ) : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-sm">
              {jurnalTerbaru.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{j.guruPengisi.pengguna.nama} · {j.jadwalSlot.rombel.nama}</p>
                    <p className="text-xs text-slate-500">{formatTanggalSingkat(dateKeYmd(j.tanggal))} · {j.jadwalSlot.mapel.nama}</p>
                  </div>
                  <Link href={`/jurnal/${j.id}`} className="font-semibold text-brand-600">Detail</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
