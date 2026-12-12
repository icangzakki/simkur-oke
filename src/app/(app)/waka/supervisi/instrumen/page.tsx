import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { NAMA_PERAN } from "@/lib/menu";
import { bacaPengaturanSupervisi } from "@/modules/supervisi/pengaturan";
import { LABEL_STATUS_INSTRUMEN, WARNA_STATUS_INSTRUMEN } from "@/modules/supervisi/status";
import { aksiBuatInstrumen, aksiGandakanInstrumen } from "./actions";
import { FormBuatInstrumen } from "./form-buat";

export const metadata = { title: "Instrumen Supervisi" };

export default async function HalamanInstrumen() {
  await wajibPeran("WAKA_KURIKULUM");
  const [seri, jenis, tahunAjaran, pengaturan] = await Promise.all([
    db.supervisiInstrumenSeri.findMany({
      include: {
        jenis: true,
        versi: {
          orderBy: { versi: "desc" },
          include: { tahunAjaran: true, _count: { select: { aspek: true, supervisi: true } } },
        },
      },
      orderBy: [{ jenisId: "asc" }, { nama: "asc" }],
    }),
    db.supervisiJenis.findMany({ where: { aktif: true }, orderBy: { id: "asc" } }),
    db.tahunAjaran.findMany({ orderBy: { nama: "desc" } }),
    bacaPengaturanSupervisi(),
  ]);

  return (
    <>
      <JudulHalaman
        judul="Instrumen Supervisi"
        deskripsi="Instrumen terbit tidak dapat diubah isinya agar data penilaian lama tetap akurat. Gunakan tombol Gandakan untuk membuat versi baru."
      />
      <section className="kartu mb-4">
        <h2 className="mb-3 font-semibold">Buat instrumen baru</h2>
        <FormBuatInstrumen aksi={aksiBuatInstrumen} jenis={jenis} tahunAjaran={tahunAjaran} skalaDefault={pengaturan.skalaDefault} />
      </section>

      <div className="space-y-4">
        {seri.map((s) => (
          <section key={s.id} className="kartu">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-navy-800">{s.nama}</h2>
                <p className="text-xs text-slate-500">{s.jenis.nama} · Sasaran: {NAMA_PERAN[s.peranSasaran]}</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Versi</th><th>Tahun Ajaran</th><th>Skala</th><th>Aspek</th><th>Dipakai</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {s.versi.map((v) => (
                    <tr key={v.id}>
                      <td className="font-semibold">v{v.versi}</td>
                      <td>{v.tahunAjaran.nama}</td>
                      <td>1–{v.skalaMaks}</td>
                      <td>{v._count.aspek}</td>
                      <td>{v._count.supervisi} jadwal</td>
                      <td><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_INSTRUMEN[v.status]}`}>{LABEL_STATUS_INSTRUMEN[v.status]}</span></td>
                      <td className="flex flex-wrap justify-end gap-2">
                        <Link href={`/waka/supervisi/instrumen/${v.id}`} className="tombol-sekunder min-h-9 px-3 py-1 text-xs">
                          {v.status === "DRAF" ? "Edit draf" : "Lihat"}
                        </Link>
                        <form action={aksiGandakanInstrumen.bind(null, v.id)}>
                          <button className="tombol-sekunder min-h-9 px-3 py-1 text-xs">Gandakan</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
