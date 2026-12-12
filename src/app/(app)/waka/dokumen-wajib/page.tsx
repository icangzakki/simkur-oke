import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { namaSemester } from "@/modules/perangkat-ajar/dashboard";
import { simpanDokumenWajib } from "./actions";
import { FormWajib } from "./form-wajib";

export const metadata = { title: "Dokumen Wajib" };

// datetime-local butuh "YYYY-MM-DDTHH:mm" dalam waktu setempat (WITA = UTC+8)
const keInput = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 16);

export default async function HalamanDokumenWajib() {
  await wajibPeran("WAKA_KURIKULUM");
  const semester = await db.semester.findFirst({ where: { aktif: true }, include: { tahunAjaran: true } });
  if (!semester) return <><JudulHalaman judul="Dokumen Wajib" /><p className="kartu text-sm">Belum ada semester aktif. Minta Admin mengaktifkan semester lewat Impor CSV Tahun Ajaran.</p></>;

  const [jenis, wajib] = await Promise.all([
    db.jenisDokumen.findMany({ orderBy: { id: "asc" } }),
    db.dokumenWajib.findMany({ where: { semesterId: semester.id } }),
  ]);
  const baris = jenis.map((j) => ({ id: j.id, nama: j.nama, tenggat: wajib.find((w) => w.jenisDokumenId === j.id) ? keInput(wajib.find((w) => w.jenisDokumenId === j.id)!.tenggat) : "" }));

  return (
    <>
      <JudulHalaman judul="Dokumen Wajib dan Tenggat" deskripsi={`Semester ${namaSemester(semester)}. Kewajiban unggah dibuat otomatis untuk setiap guru berdasarkan pengampunya.`} />
      <section className="kartu"><FormWajib aksi={simpanDokumenWajib.bind(null, semester.id)} baris={baris} /></section>
    </>
  );
}
