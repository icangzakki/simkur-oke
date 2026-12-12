import { wajibPeran } from "@/server/session";
import { DEFINISI, JENIS_IMPOR } from "@/server/impor/jenis";
import { JudulHalaman } from "@/components/ui";
import { FormImpor } from "./form-impor";

export const metadata = { title: "Impor CSV" };

export default async function HalamanImpor({ searchParams }: { searchParams: Promise<{ jenis?: string }> }) {
  await wajibPeran("ADMIN");
  const { jenis } = await searchParams;
  const daftar = [...JENIS_IMPOR]
    .map((kode) => ({ kode, ...DEFINISI[kode], kolom: [...DEFINISI[kode].kolom] }))
    .sort((a, b) => a.urutan - b.urutan)
    .map(({ contoh: _c, ...sisa }) => sisa);

  return (
    <>
      <JudulHalaman judul="Impor Data Master dari CSV" deskripsi="Impor sesuai urutan di bawah, karena data berikutnya merujuk ke data sebelumnya." />
      <section className="kartu mb-4">
        <h2 className="mb-2 font-semibold">Template dan petunjuk</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {daftar.map((d) => (
            <li key={d.kode} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium">{d.urutan}. {d.judul}</p>
                <p className="text-slate-500">{d.petunjuk}</p>
                <p className="mt-1 text-xs text-slate-400">Kolom: {d.kolom.join(", ")}</p>
              </div>
              <a href={`/api/impor/template/${d.kode}`} className="tombol-sekunder shrink-0">⬇ Template</a>
            </li>
          ))}
        </ul>
      </section>
      <FormImpor jenisAwal={daftar.some((d) => d.kode === jenis) ? jenis! : "jurusan"} daftar={daftar} />
    </>
  );
}
