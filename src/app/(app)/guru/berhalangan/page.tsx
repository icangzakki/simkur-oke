import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { dateKeYmd, formatTanggalSingkat, tanggalWita } from "@/lib/wita";
import { LABEL_KATEGORI_BERHALANGAN, LABEL_STATUS_JAM, WARNA_STATUS_JAM } from "@/modules/jurnal/status";
import { aksiBatalkanJamGuru } from "./actions";
import { FormLaporBerhalangan } from "./form-lapor";

export const metadata = { title: "Lapor Berhalangan" };

export default async function HalamanBerhalanganGuru() {
  const guru = await wajibPeran("GURU");
  const riwayat = await db.berhalangan.findMany({
    where: { guruId: guru.id },
    include: {
      jam: {
        include: {
          jadwalSlot: { include: { mapel: true, rombel: true } },
          penugasan: {
            where: { status: { in: ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI"] } },
            include: { guruPengganti: { include: { pengguna: { select: { nama: true } } } } },
            take: 1,
          },
        },
        orderBy: [{ tanggal: "asc" }, { jadwalSlot: { jamKe: "asc" } }],
      },
    },
    orderBy: { dibuatAt: "desc" },
    take: 20,
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="mb-1"><Link href="/guru/jurnal" className="text-sm font-medium text-brand-600 hover:underline">← Jurnal Hari Ini</Link></div>
      <JudulHalaman judul="Lapor Berhalangan Mengajar" deskripsi="Seluruh jam mengajar Anda pada hari efektif di rentang tanggal yang dipilih akan masuk antrean pengaturan pengganti." />

      <section className="kartu">
        <FormLaporBerhalangan tanggalDefault={tanggalWita()} />
      </section>

      <section className="kartu space-y-4">
        <h2 className="font-semibold">Riwayat laporan saya ({riwayat.length})</h2>
        {riwayat.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada riwayat laporan berhalangan.</p>
        ) : (
          riwayat.map((b) => (
            <div key={b.id} className="rounded-2xl border border-slate-200 p-3.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {formatTanggalSingkat(dateKeYmd(b.tanggalMulai))}
                  {dateKeYmd(b.tanggalSelesai) !== dateKeYmd(b.tanggalMulai) ? ` – ${formatTanggalSingkat(dateKeYmd(b.tanggalSelesai))}` : ""}
                  {" · "}{LABEL_KATEGORI_BERHALANGAN[b.kategori]}
                  {b.mendadak && <span className="ml-1.5 text-xs text-slate-500">(dicatat mendadak)</span>}
                </p>
                {b.lampiranKunci && (
                  <a href={`/api/berhalangan/${b.id}/lampiran`} className="text-xs font-semibold text-brand-600 hover:underline">
                    ⬇ {b.lampiranNama ?? "Lampiran"}
                  </a>
                )}
              </div>
              {b.uraian && <p className="mt-1 text-xs text-slate-600">Alasan: {b.uraian}</p>}
              {b.tugasSiswa && <p className="mt-1 text-xs text-slate-600">Titipan tugas: {b.tugasSiswa}</p>}
              <ul className="mt-2.5 divide-y divide-slate-100 border-t border-slate-100">
                {b.jam.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <span>
                      {formatTanggalSingkat(dateKeYmd(j.tanggal))} · Jam {j.jadwalSlot.jamKe} · {j.jadwalSlot.rombel.nama} ({j.jadwalSlot.mapel.nama})
                      {j.penugasan[0] && <> · Pengganti: <b>{j.penugasan[0].guruPengganti.pengguna.nama}</b></>}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${WARNA_STATUS_JAM[j.status]}`}>{LABEL_STATUS_JAM[j.status]}</span>
                      {(j.status === "MENUNGGU_PENGGANTI" || j.status === "PENGGANTI_DITETAPKAN") && (
                        <form action={aksiBatalkanJamGuru.bind(null, j.id)}>
                          <button className="text-rose-600 hover:underline">Batalkan</button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
