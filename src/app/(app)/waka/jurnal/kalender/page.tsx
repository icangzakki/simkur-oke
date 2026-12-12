import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { namaSemester } from "@/modules/perangkat-ajar/dashboard";
import { LABEL_JENIS_HARI, WARNA_JENIS_HARI } from "@/modules/jurnal/status";
import { dateKeYmd, formatTanggalLengkap } from "@/lib/wita";
import { aksiHapusKalender, aksiSimpanKalender } from "./actions";
import { FormKalender } from "./form";

export const metadata = { title: "Kalender Akademik" };

export default async function HalamanKalender() {
  await wajibPeran("WAKA_KURIKULUM");
  const semester = await db.semester.findFirst({ where: { aktif: true }, include: { tahunAjaran: true } });
  if (!semester) return <><JudulHalaman judul="Kalender Akademik" /><p className="kartu text-sm">Belum ada semester aktif.</p></>;

  const daftar = await db.kalenderHari.findMany({ where: { semesterId: semester.id }, orderBy: { tanggal: "asc" } });

  return (
    <>
      <JudulHalaman
        judul="Kalender Akademik (Hari Efektif & Libur)"
        deskripsi={`Semester ${namaSemester(semester)}. Hari Libur dan Tanpa KBM tidak dihitung sebagai "jurnal belum diisi" dan dilewati pada batas waktu pengisian.`}
      />
      <section className="kartu mb-4">
        <h2 className="mb-3 font-semibold">Catat hari libur / tanpa KBM / hari efektif khusus</h2>
        <FormKalender semesterId={semester.id} aksi={aksiSimpanKalender} />
      </section>
      <section className="kartu">
        <h2 className="mb-3 font-semibold">Daftar tanggal khusus ({daftar.length})</h2>
        {daftar.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada tanggal khusus. Seluruh hari sekolah reguler dihitung sebagai hari efektif.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th /></tr></thead>
              <tbody>
                {daftar.map((d) => (
                  <tr key={d.id}>
                    <td className="font-medium">{formatTanggalLengkap(dateKeYmd(d.tanggal))}</td>
                    <td><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_JENIS_HARI[d.jenis]}`}>{LABEL_JENIS_HARI[d.jenis]}</span></td>
                    <td>{d.keterangan || "-"}</td>
                    <td className="text-right">
                      <form action={aksiHapusKalender.bind(null, d.id)}>
                        <button className="text-xs font-semibold text-rose-600 hover:underline">Hapus</button>
                      </form>
                    </td>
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
