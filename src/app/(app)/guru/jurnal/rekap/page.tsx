import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { bulanIniWita, dateKeYmd, formatTanggalSingkat, rentangBulan, ymdKeDate } from "@/lib/wita";
import { namaSemester, semesterTersedia } from "@/modules/perangkat-ajar/dashboard";
import { hitungRekapJurnal } from "@/modules/jurnal/rekap";

export const metadata = { title: "Rekap Jurnal Saya" };

export default async function RekapJurnalGuru({ searchParams }: { searchParams: Promise<{ bulan?: string; semester?: string }> }) {
  const guru = await wajibPeran("GURU");
  const sp = await searchParams;
  const semesters = await semesterTersedia();
  const semester = semesters.find((s) => s.id === Number(sp.semester)) ?? semesters.find((s) => s.aktif) ?? semesters[0];
  const bulan = sp.bulan && /^\d{4}-\d{2}$/.test(sp.bulan) ? sp.bulan : bulanIniWita();

  if (!semester) return <><JudulHalaman judul="Rekap Jurnal Saya" /><p className="kartu text-sm">Belum ada semester aktif.</p></>;

  const { awal, akhir } = rentangBulan(bulan);
  const [rekap, jurnalBulan] = await Promise.all([
    hitungRekapJurnal({ semesterId: semester.id, mulai: awal, selesai: akhir, guruId: guru.id }),
    db.jurnal.findMany({
      where: {
        tanggal: { gte: ymdKeDate(awal), lte: ymdKeDate(akhir) },
        status: "TERKIRIM",
        guruPengisiId: guru.id,
      },
      include: { jadwalSlot: { include: { mapel: true, rombel: true } } },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
    }),
  ]);

  const saya = rekap.perGuru[0];

  return (
    <div className="space-y-4">
      <JudulHalaman judul="Rekap Jurnal Pribadi" deskripsi="Hanya menghitung hari efektif belajar pada zona WITA." />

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
        <button className="tombol self-end">Tampilkan</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={saya?.terjadwal ?? 0} label={`Terjadwal (${rekap.hariEfektif} hr efektif)`} warna="biru" />
        <KartuStatistik angka={saya?.terlaksana ?? 0} label="Terlaksana" warna="hijau" />
        <KartuStatistik angka={saya?.jamPengganti ?? 0} label="Jam sebagai pengganti" warna="ungu" />
        <KartuStatistik angka={`${saya?.belumDiisi ?? 0} / ${saya?.terlambat ?? 0}`} label="Belum diisi / Terlambat" warna="koral" />
      </div>

      <section className="kartu">
        <h2 className="mb-3 font-semibold">Riwayat Jurnal Terkirim ({jurnalBulan.length})</h2>
        {jurnalBulan.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada jurnal terkirim pada bulan ini.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead><tr><th>Tanggal</th><th>Jam</th><th>Rombel & Mapel</th><th>Status</th><th /></tr></thead>
              <tbody>
                {jurnalBulan.map((j) => (
                  <tr key={j.id}>
                    <td>{formatTanggalSingkat(dateKeYmd(j.tanggal))}</td>
                    <td>Jam {j.jadwalSlot.jamKe}</td>
                    <td>{j.jadwalSlot.rombel.nama} · {j.jadwalSlot.mapel.nama}</td>
                    <td className="space-x-1">
                      <span>{j.terlaksana ? "Terlaksana" : "Tidak terlaksana"}</span>
                      {j.sebagaiPengganti && <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-800">Pengganti</span>}
                      {j.terlambat && <span className="rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-700">Terlambat</span>}
                    </td>
                    <td><Link href={`/jurnal/${j.id}`} className="font-semibold text-brand-600">Lihat</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
