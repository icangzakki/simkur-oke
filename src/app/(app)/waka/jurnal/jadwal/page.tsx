import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { namaSemester } from "@/modules/perangkat-ajar/dashboard";
import { KOLOM_JADWAL } from "@/modules/jurnal/jadwal";
import { dateKeYmd, formatTanggalSingkat, tanggalWita } from "@/lib/wita";
import { aksiImporJadwal } from "./actions";
import { FormImporJadwal } from "./form-impor";

export const metadata = { title: "Impor Jadwal Pelajaran" };

export default async function HalamanJadwalPelajaran() {
  await wajibPeran("WAKA_KURIKULUM");
  const semester = await db.semester.findFirst({ where: { aktif: true }, include: { tahunAjaran: true } });
  if (!semester) return <><JudulHalaman judul="Jadwal Pelajaran" /><p className="kartu text-sm">Belum ada semester aktif.</p></>;

  const versi = await db.jadwalVersi.findMany({
    where: { semesterId: semester.id },
    include: { _count: { select: { slot: true } } },
    orderBy: { berlakuMulai: "desc" },
  });

  return (
    <>
      <JudulHalaman
        judul="Jadwal Pelajaran (Impor CSV Berversi)"
        deskripsi={`Semester ${namaSemester(semester)}. Versi baru tidak menimpa versi lama agar jurnal lampau tetap merujuk jadwal aslinya.`}
      />

      <section className="kartu mb-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Impor jadwal baru dari aplikasi jadwal sekolah</h2>
            <p className="text-xs text-slate-500">Kolom wajib: {KOLOM_JADWAL.join(", ")}</p>
          </div>
          <a href="/api/jurnal/template-jadwal" className="tombol-sekunder">⬇ Unduh Template CSV</a>
        </div>
        <FormImporJadwal semesterId={semester.id} tanggalDefault={tanggalWita()} aksi={aksiImporJadwal} />
      </section>

      <section className="kartu">
        <h2 className="mb-3 font-semibold">Riwayat versi jadwal ({versi.length})</h2>
        {versi.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada jadwal yang diimpor pada semester ini.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead><tr><th>Versi</th><th>Berlaku Mulai</th><th>Berlaku Sampai</th><th>Slot</th><th>Sumber</th></tr></thead>
              <tbody>
                {versi.map((v) => (
                  <tr key={v.id}>
                    <td className="font-medium">{v.nama}</td>
                    <td>{formatTanggalSingkat(dateKeYmd(v.berlakuMulai))}</td>
                    <td>{v.berlakuSampai ? formatTanggalSingkat(dateKeYmd(v.berlakuSampai)) : <span className="text-emerald-700 font-semibold">Aktif</span>}</td>
                    <td className="tabular-nums">{v._count.slot}</td>
                    <td>{v.sumber}</td>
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
