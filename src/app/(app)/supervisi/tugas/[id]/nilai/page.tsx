import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/server/db";
import { wajibLogin } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { LencanaStatus } from "@/components/lencana";
import { bolehNilaiSupervisi } from "@/modules/supervisi/akses";
import { ambilPerangkatAjarSubjek } from "@/modules/supervisi/integrasi";
import { bacaPengaturanSupervisi } from "@/modules/supervisi/pengaturan";
import { fmtJamWita, fmtTanggalWita } from "@/modules/supervisi/status";
import { aksiKunciPenilaian } from "./actions";
import { FormPenilaian } from "./form-nilai";

export const metadata = { title: "Isi Penilaian Supervisi" };

export default async function HalamanNilaiSupervisi({ params }: { params: Promise<{ id: string }> }) {
  const pengguna = await wajibLogin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [s, pengaturan] = await Promise.all([
    db.supervisi.findUnique({
      where: { id },
      include: {
        jenis: true,
        subjek: { select: { nama: true } },
        pengampu: { include: { mapel: true, rombel: true } },
        instrumen: {
          include: {
            seri: true,
            aspek: {
              orderBy: { urutan: "asc" },
              include: { indikator: { orderBy: { urutan: "asc" }, include: { deskriptor: { orderBy: { skor: "asc" } } } } },
            },
          },
        },
        skor: true,
        hasil: true,
      },
    }),
    bacaPengaturanSupervisi(),
  ]);

  if (!s) notFound();
  if (s.status === "TERKUNCI" && s.penilaiId === pengguna.id) redirect(`/supervisi/${id}`);
  if (!bolehNilaiSupervisi(pengguna, s)) notFound();

  // Integrasi Tahap 1: pada supervisi Administrasi, tampilkan perangkat ajar guru subjek sebagai referensi.
  const perangkatAjar = s.jenis.kode === "ADMINISTRASI" ? await ambilPerangkatAjarSubjek(s.subjekId, s.semesterId) : [];

  const skorAwal: Record<number, { skor?: number; catatan: string }> = {};
  for (const x of s.skor) skorAwal[x.indikatorId] = { skor: x.skor, catatan: x.catatan ?? "" };

  return (
    <>
      <div className="mb-3"><Link href="/supervisi/tugas" className="text-sm font-medium text-brand-600 hover:underline">← Tugas menilai</Link></div>
      <JudulHalaman
        judul={`${s.jenis.nama} · ${s.subjek.nama}`}
        deskripsi={`${s.instrumen.seri.nama} (v${s.instrumen.versi})${s.pengampu ? ` · ${s.pengampu.mapel.nama} (${s.pengampu.rombel.nama})` : ""} · ${fmtTanggalWita(s.mulai)}, ${fmtJamWita(s.mulai)}–${fmtJamWita(s.selesai)}`}
      />

      <div className={perangkatAjar.length > 0 ? "grid gap-4 lg:grid-cols-3" : ""}>
        <div className={perangkatAjar.length > 0 ? "lg:col-span-2" : ""}>
          <FormPenilaian
            supervisiId={s.id}
            aspek={s.instrumen.aspek.map((a) => ({
              id: a.id, urutan: a.urutan, nama: a.nama, bobot: Number(a.bobot),
              indikator: a.indikator.map((ind) => ({
                id: ind.id, urutan: ind.urutan, uraian: ind.uraian, bobot: Number(ind.bobot),
                deskriptor: ind.deskriptor.map((d) => ({ skor: d.skor, uraian: d.uraian })),
              })),
            }))}
            skalaMaks={s.instrumen.skalaMaks}
            ambang={pengaturan.ambangKategori}
            skorAwal={skorAwal}
            ringkasanAwal={{
              kesimpulan: s.hasil?.kesimpulan ?? "",
              kekuatan: s.hasil?.kekuatan ?? "",
              areaPerbaikan: s.hasil?.areaPerbaikan ?? "",
            }}
            aksiKunci={aksiKunciPenilaian.bind(null, s.id)}
          />
        </div>

        {s.jenis.kode === "ADMINISTRASI" && (
          <aside className="kartu h-fit space-y-3">
            <h2 className="font-semibold text-navy-800">Referensi Perangkat Ajar Guru</h2>
            {perangkatAjar.length === 0 ? (
              <p className="text-xs text-slate-500">Guru ini belum memiliki daftar kewajiban perangkat ajar pada semester ini.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {perangkatAjar.map((p) => (
                  <li key={p.kewajibanId} className="space-y-1 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-800">{p.jenis}</p>
                        <p className="text-slate-500">{p.mapel} · {p.rombel}</p>
                      </div>
                      <LencanaStatus status={p.status} />
                    </div>
                    {p.versiTerkini ? (
                      <a href={`/api/berkas/${p.versiTerkini.id}`} className="inline-block font-semibold text-brand-600 hover:underline">
                        ⬇ Unduh v{p.versiTerkini.nomorVersi} ({p.versiTerkini.namaAsli})
                      </a>
                    ) : (
                      <p className="text-slate-400">Belum ada berkas diunggah.</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}
      </div>
    </>
  );
}
