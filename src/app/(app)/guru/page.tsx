import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { ambilBaris, namaSemester } from "@/modules/perangkat-ajar/dashboard";
import { BannerSambutan, KartuStatistik } from "@/components/ui";
import { DaftarAntrean } from "@/components/daftar-antrean";

export const metadata = { title: "Beranda Guru" };

export default async function BerandaGuru() {
  const pengguna = await wajibPeran("GURU");
  const semester = await db.semester.findFirst({ where: { aktif: true }, include: { tahunAjaran: true } });
  // Hanya kewajiban milik guru yang sedang login.
  const baris = await ambilBaris({ pengampu: { guruId: pengguna.id } }, semester?.id ?? null);
  const urut = [...baris].sort((a, b) => a.tenggat.getTime() - b.tenggat.getTime());
  const perluTindakan = urut.filter((b) => b.status === "REVISI");
  const belum = urut.filter((b) => b.status === "BELUM");
  const disahkan = urut.filter((b) => b.status === "DISAHKAN").length;
  const proses = urut.length - perluTindakan.length - belum.length - disahkan;

  // Catatan revisi terbaru per dokumen yang direvisi.
  const logRevisi = perluTindakan.length
    ? await db.logStatus.findMany({ where: { kewajibanId: { in: perluTindakan.map((b) => b.id) }, keStatus: "REVISI" }, orderBy: { id: "desc" } })
    : [];
  const catatan = new Map<number, string>();
  for (const l of logRevisi) if (!catatan.has(l.kewajibanId)) catatan.set(l.kewajibanId, l.catatan ?? "");

  return (
    <>
      <BannerSambutan
        judul={`Halo, ${pengguna.nama}!`}
        deskripsi={`${semester ? `Semester ${namaSemester(semester)}. ` : ""}Anda memiliki ${belum.length} perangkat ajar belum diunggah dan ${perluTindakan.length} perlu revisi.`}
        ctaLabel="Isi Jurnal Hari Ini"
        ctaHref="/guru/jurnal"
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={belum.length} label="Belum diunggah" warna="koral" />
        <KartuStatistik angka={perluTindakan.length} label="Perlu revisi" warna="ungu" />
        <KartuStatistik angka={proses} label="Dalam proses" warna="biru" />
        <KartuStatistik angka={disahkan} label="Disahkan" warna="hijau" />
      </div>

      {perluTindakan.length > 0 && (
        <section className="kartu mb-4 border-l-4 border-rose-500">
          <h2 className="mb-2 font-semibold text-rose-700">Perlu ditindaklanjuti ({perluTindakan.length})</h2>
          <ul className="space-y-3">{perluTindakan.map((b) => (
            <li key={b.id} className="text-sm"><a href={`/dokumen/${b.id}`} className="font-medium text-brand-700 underline">{b.jenis} · {b.mapel} · {b.rombel}</a>
              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-rose-50 p-2 text-rose-900">{catatan.get(b.id)}</p></li>
          ))}</ul>
        </section>
      )}

      <section className="kartu">
        <h2 className="mb-1 font-semibold">Kewajiban dokumen ({urut.length})</h2>
        <DaftarAntrean baris={urut} tampilGuru={false} kosong="Belum ada kewajiban. Waka belum menetapkan dokumen wajib, atau Anda belum punya pengampuan." />
      </section>
    </>
  );
}
