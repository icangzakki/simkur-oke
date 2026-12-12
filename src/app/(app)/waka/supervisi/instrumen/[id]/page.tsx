import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { NAMA_PERAN } from "@/lib/menu";
import { LABEL_STATUS_INSTRUMEN, WARNA_STATUS_INSTRUMEN } from "@/modules/supervisi/status";
import { aksiArsipkanInstrumen, aksiGandakanInstrumen, aksiSimpanStruktur, aksiTerbitkanInstrumen } from "../actions";
import { EditorInstrumen } from "./editor";

export const metadata = { title: "Detail Instrumen" };

export default async function DetailInstrumen({ params }: { params: Promise<{ id: string }> }) {
  await wajibPeran("WAKA_KURIKULUM");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const inst = await db.supervisiInstrumen.findUnique({
    where: { id },
    include: {
      seri: { include: { jenis: true } },
      tahunAjaran: true,
      aspek: {
        orderBy: { urutan: "asc" },
        include: { indikator: { orderBy: { urutan: "asc" }, include: { deskriptor: { orderBy: { skor: "asc" } } } } },
      },
    },
  });
  if (!inst) notFound();

  const awal = inst.aspek.map((a) => ({
    nama: a.nama,
    bobot: Number(a.bobot),
    indikator: a.indikator.map((ind) => ({
      uraian: ind.uraian,
      bobot: Number(ind.bobot),
      deskriptor: ind.deskriptor.map((d) => ({ skor: d.skor, uraian: d.uraian })),
    })),
  }));

  return (
    <>
      <div className="mb-3"><Link href="/waka/supervisi/instrumen" className="text-sm font-medium text-brand-600 hover:underline">← Daftar instrumen</Link></div>
      <JudulHalaman
        judul={`${inst.seri.nama} (v${inst.versi})`}
        deskripsi={`${inst.seri.jenis.nama} · Sasaran ${NAMA_PERAN[inst.seri.peranSasaran]} · TA ${inst.tahunAjaran.nama} · Skala 1–${inst.skalaMaks}`}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${WARNA_STATUS_INSTRUMEN[inst.status]}`}>{LABEL_STATUS_INSTRUMEN[inst.status]}</span>
        <form action={aksiGandakanInstrumen.bind(null, inst.id)}>
          <button className="tombol-sekunder min-h-9 px-3 py-1 text-xs">Gandakan menjadi versi baru</button>
        </form>
        {inst.status === "TERBIT" && (
          <form action={aksiArsipkanInstrumen.bind(null, inst.id)}>
            <button className="tombol-sekunder min-h-9 px-3 py-1 text-xs text-slate-600">Arsipkan</button>
          </form>
        )}
      </div>

      <EditorInstrumen
        awal={awal}
        skalaMaks={inst.skalaMaks}
        bisaEdit={inst.status === "DRAF"}
        simpan={aksiSimpanStruktur.bind(null, inst.id)}
        terbitkan={aksiTerbitkanInstrumen.bind(null, inst.id)}
      />
    </>
  );
}
