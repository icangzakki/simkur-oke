import Link from "next/link";
import { notFound } from "next/navigation";
import { wajibPeran } from "@/server/session";
import { db } from "@/server/db";
import { getSemesterAktif } from "@/server/cache";
import { bulanIniWita } from "@/lib/wita";
import { JudulHalaman } from "@/components/ui";
import { namaSemester } from "@/modules/perangkat-ajar/dashboard";
import { cakupanSupervisi } from "@/modules/supervisi/akses";
import { fmtTanggalWita } from "@/modules/supervisi/status";
import { cariLaporan, peranUtamaUntukLaporan } from "@/modules/laporan/registry";
import { PanelLaporan } from "./panel-laporan";

export const metadata = { title: "Buat Laporan" };

export default async function HalamanDetailLaporan({ params }: { params: Promise<{ kode: string }> }) {
  const pengguna = await wajibPeran("KEPSEK", "WAKA_KURIKULUM", "KAJUR", "GURU");
  const { kode } = await params;
  const def = cariLaporan(kode);
  if (!def) notFound();

  const peran = peranUtamaUntukLaporan(pengguna, def);
  if (!peran) notFound();

  const adalahSekolah = pengguna.peran.includes("WAKA_KURIKULUM") || pengguna.peran.includes("KEPSEK");
  const adalahKajur = !adalahSekolah && pengguna.peran.includes("KAJUR");
  const adalahGuruSaja = !adalahSekolah && !adalahKajur;

  const [semesterAktif, semesterList, jurusanList, guruList, supervisiList] = await Promise.all([
    getSemesterAktif(),
    db.semester.findMany({ include: { tahunAjaran: true }, orderBy: [{ aktif: "desc" }, { id: "desc" }] }),
    def.parameterAktif.includes("jurusan") && !adalahGuruSaja
      ? db.jurusan.findMany({
          where: adalahKajur ? { id: { in: pengguna.jurusanKajur } } : {},
          orderBy: { nama: "asc" },
          select: { id: true, kode: true, nama: true },
        })
      : Promise.resolve([]),
    def.parameterAktif.includes("guru") && !adalahGuruSaja
      ? db.guru.findMany({
          where: {
            pengguna: { aktif: true },
            ...(adalahKajur
              ? {
                  OR: [
                    { jurusanIndukId: { in: pengguna.jurusanKajur } },
                    { pengampu: { some: { rombel: { jurusanId: { in: pengguna.jurusanKajur } } } } },
                  ],
                }
              : {}),
          },
          include: { pengguna: { select: { id: true, nama: true } } },
          orderBy: { pengguna: { nama: "asc" } },
        })
      : Promise.resolve([]),
    def.parameterAktif.includes("supervisi")
      ? (async () => {
          const cakupan = cakupanSupervisi(pengguna);
          if (!cakupan) return [];
          return db.supervisi.findMany({
            where: { AND: [cakupan, { status: "TERKUNCI" }] },
            include: {
              subjek: { select: { nama: true } },
              jenis: { select: { nama: true } },
            },
            orderBy: { dikunciAt: "desc" },
            take: 100,
          });
        })()
      : Promise.resolve([]),
  ]);

  return (
    <>
      <div className="mb-3">
        <Link href="/laporan" className="text-xs font-semibold text-brand-700 hover:underline">
          ← Kembali ke Pusat Laporan
        </Link>
      </div>
      <JudulHalaman judul={def.nama} deskripsi={def.deskripsi} />

      <PanelLaporan
        kodeLaporan={def.kode}
        formatDidukung={def.formatDidukung}
        bisaTerbit={def.bisaTerbit && pengguna.peran.includes("WAKA_KURIKULUM")}
        parameterAktif={def.parameterAktif}
        semesterDefault={semesterAktif?.id ?? semesterList[0]?.id ?? null}
        bulanDefault={bulanIniWita()}
        semesters={semesterList.map((s) => ({ id: s.id, label: `${namaSemester(s)}${s.aktif ? " (Aktif)" : ""}` }))}
        jurusans={jurusanList.map((j) => ({ id: j.id, label: `${j.kode} — ${j.nama}` }))}
        gurus={guruList.map((g) => ({ id: g.penggunaId, label: g.pengguna.nama }))}
        supervisis={supervisiList.map((s) => ({
          id: s.id,
          label: `${s.subjek.nama} · ${s.jenis.nama} (${fmtTanggalWita(s.mulai)})`,
        }))}
        cakupanTeks={
          adalahGuruSaja
            ? `Cakupan data otomatis terkunci pada akun Anda (${pengguna.nama}).`
            : adalahKajur
              ? "Cakupan data otomatis dibatasi pada jurusan yang Anda pimpin."
              : "Anda dapat memilih seluruh sekolah atau menyaring per jurusan/guru."
        }
      />
    </>
  );
}
