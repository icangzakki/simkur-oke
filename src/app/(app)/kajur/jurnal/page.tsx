import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { bulanIniWita, dateKeYmd, formatTanggalSingkat, rentangBulan, ymdKeDate } from "@/lib/wita";
import { namaSemester, persen, semesterTersedia } from "@/modules/perangkat-ajar/dashboard";
import { hitungRekapJurnal } from "@/modules/jurnal/rekap";
import { LABEL_KATEGORI_BERHALANGAN } from "@/modules/jurnal/status";

export const metadata = { title: "Jurnal & Kehadiran Jurusan — Kajur" };

export default async function DashboardJurnalKajur({ searchParams }: { searchParams: Promise<{ bulan?: string; semester?: string }> }) {
  const kajur = await wajibPeran("KAJUR");
  const sp = await searchParams;
  const semesters = await semesterTersedia();
  const semester = semesters.find((s) => s.id === Number(sp.semester)) ?? semesters.find((s) => s.aktif) ?? semesters[0];
  const bulan = sp.bulan && /^\d{4}-\d{2}$/.test(sp.bulan) ? sp.bulan : bulanIniWita();

  if (!semester) return <><JudulHalaman judul="Jurnal Jurusan" /><p className="kartu text-sm">Belum ada semester aktif.</p></>;

  const { awal, akhir } = rentangBulan(bulan);
  const [rekap, jurnalTerbaru, ketidakhadiran] = await Promise.all([
    hitungRekapJurnal({ semesterId: semester.id, mulai: awal, selesai: akhir, jurusanIds: kajur.jurusanKajur }),
    db.jurnal.findMany({
      where: {
        tanggal: { gte: ymdKeDate(awal), lte: ymdKeDate(akhir) },
        status: "TERKIRIM",
        jadwalSlot: { rombel: { jurusanId: { in: kajur.jurusanKajur } } },
      },
      include: {
        jadwalSlot: { include: { mapel: true, rombel: true } },
        guruPengisi: { include: { pengguna: { select: { nama: true } } } },
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      take: 30,
    }),
    // Privasi ketat: Kajur HANYA memilih kategori & tanggal, TIDAK pernah mengambil uraian atau lampiran!
    db.berhalanganJam.findMany({
      where: {
        tanggal: { gte: ymdKeDate(awal), lte: ymdKeDate(akhir) },
        status: { not: "DIBATALKAN" },
        jadwalSlot: { rombel: { jurusanId: { in: kajur.jurusanKajur } } },
      },
      select: {
        id: true, tanggal: true, status: true,
        berhalangan: { select: { kategori: true, guru: { select: { pengguna: { select: { nama: true } } } } } },
        jadwalSlot: { select: { jamKe: true, rombel: { select: { nama: true } }, mapel: { select: { nama: true } } } },
      },
      orderBy: { tanggal: "desc" },
      take: 30,
    }),
  ]);

  const terisi = rekap.terlaksana + rekap.tidakTerlaksana;

  return (
    <div className="space-y-4">
      <JudulHalaman judul="Jurnal & Kehadiran Program Keahlian" deskripsi="Kepatuhan jurnal dan ketidakhadiran guru di jurusan Anda (kategori saja, tanpa detail alasan sensitif)." />

      <form className="kartu grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor="bulan" className="label">Bulan</label>
          <input id="bulan" name="bulan" type="month" defaultValue={bulan} className="input" />
        </div>
        <div>
          <label htmlFor="semester" className="label">Semester</label>
          <select id="semester" name="semester" defaultValue={semester.id} className="input">
            {semesters.map((s) => <option key={s.id} value={s.id}>{namaSemester(s)}</option>)}
          </select>
        </div>
        <button className="tombol self-end">Terapkan</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={`${Math.round(persen(terisi, rekap.totalTerjadwal))}%`} label="Kepatuhan jurnal jurusan" warna="biru" />
        <KartuStatistik angka={rekap.belumDiisi} label="Jam belum diisi" warna="koral" />
        <KartuStatistik angka={rekap.terlaksana} label="Jam terlaksana" warna="hijau" />
        <KartuStatistik angka={ketidakhadiran.length} label="Jam berhalangan" warna="ungu" />
      </div>

      <section className="kartu overflow-x-auto">
        <h2 className="mb-3 font-semibold">Rekap per guru jurusan ({rekap.perGuru.length})</h2>
        <table className="tabel">
          <thead><tr><th>Guru</th><th>Terjadwal</th><th>Terlaksana</th><th>Belum Diisi</th><th>Berhalangan</th><th>Pengganti</th></tr></thead>
          <tbody>
            {rekap.perGuru.map((g) => (
              <tr key={g.guruId}>
                <td className="font-medium">{g.nama}</td>
                <td className="tabular-nums">{g.terjadwal}</td>
                <td className="tabular-nums">{g.terlaksana}</td>
                <td className={`tabular-nums ${g.belumDiisi > 0 ? "font-bold text-rose-600" : ""}`}>{g.belumDiisi}</td>
                <td className="tabular-nums">{g.berhalanganJam}</td>
                <td className="tabular-nums">{g.jamPengganti}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Ketidakhadiran jurusan (kategori saja)</h2>
          {ketidakhadiran.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada ketidakhadiran tercatat pada bulan ini.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {ketidakhadiran.map((k) => (
                <li key={k.id} className="flex justify-between gap-2 py-2">
                  <span>{formatTanggalSingkat(dateKeYmd(k.tanggal))} · {k.berhalangan.guru.pengguna.nama} ({k.jadwalSlot.rombel.nama})</span>
                  <span className="font-semibold text-slate-600">{LABEL_KATEGORI_BERHALANGAN[k.berhalangan.kategori]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Jurnal terbaru jurusan ({jurnalTerbaru.length})</h2>
          {jurnalTerbaru.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada jurnal terkirim.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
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
