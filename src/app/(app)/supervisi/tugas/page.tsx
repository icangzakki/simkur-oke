import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { NAMA_PERAN } from "@/lib/menu";
import { fmtJamWita, fmtTanggalWita, LABEL_STATUS_SUPERVISI, WARNA_STATUS_SUPERVISI } from "@/modules/supervisi/status";

export const metadata = { title: "Tugas Menilai Supervisi" };

export default async function HalamanTugasSupervisi() {
  const pengguna = await wajibPeran("WAKA_KURIKULUM", "KAJUR", "KEPSEK");
  const semester = await db.semester.findFirst({ where: { aktif: true } });

  const tugas = semester
    ? await db.supervisi.findMany({
        where: { penilaiId: pengguna.id, semesterId: semester.id, status: { not: "DIBATALKAN" } },
        include: {
          jenis: true,
          subjek: { select: { nama: true } },
          pengampu: { include: { mapel: true, rombel: true } },
          hasil: true,
          rtl: { select: { status: true } },
        },
        orderBy: { mulai: "asc" },
      })
    : [];

  const belum = tugas.filter((t) => t.status === "DIJADWALKAN");
  const draf = tugas.filter((t) => t.status === "DRAF");
  const selesai = tugas.filter((t) => t.status === "TERKUNCI");
  const rtlMenunggu = tugas.reduce((n, t) => n + t.rtl.filter((r) => r.status === "SELESAI").length, 0);

  return (
    <>
      <JudulHalaman judul="Tugas Menilai Supervisi" deskripsi="Daftar supervisi yang ditugaskan kepada Anda pada semester aktif." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={belum.length} label="Terjadwal" warna="biru" />
        <KartuStatistik angka={draf.length} label="Draf berlangsung" warna="koral" />
        <KartuStatistik angka={selesai.length} label="Selesai (terkunci)" warna="hijau" />
        <KartuStatistik angka={rtlMenunggu} label="RTL menunggu verifikasi" warna="ungu" />
      </div>

      <section className="kartu">
        <h2 className="mb-3 font-semibold">Semua tugas ({tugas.length})</h2>
        {tugas.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada tugas supervisi untuk Anda pada semester ini.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {tugas.map((t) => {
              const bisaNilai = t.status === "DIJADWALKAN" || t.status === "DRAF";
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {t.subjek.nama} <span className="text-xs text-slate-500">({NAMA_PERAN[t.peranSubjek]})</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.jenis.nama}{t.pengampu ? ` · ${t.pengampu.mapel.nama} (${t.pengampu.rombel.nama})` : ""} · {fmtTanggalWita(t.mulai)}, {fmtJamWita(t.mulai)}–{fmtJamWita(t.selesai)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_SUPERVISI[t.status]}`}>
                      {LABEL_STATUS_SUPERVISI[t.status]}
                    </span>
                    <Link
                      href={bisaNilai ? `/supervisi/tugas/${t.id}/nilai` : `/supervisi/${t.id}`}
                      className={bisaNilai ? "tombol min-h-10 px-3 text-xs" : "tombol-sekunder min-h-10 px-3 text-xs"}
                    >
                      {bisaNilai ? (t.status === "DRAF" ? "Lanjutkan" : "Mulai nilai") : "Hasil & RTL"}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
