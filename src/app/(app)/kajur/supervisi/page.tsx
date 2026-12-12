import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { fmtJamWita, fmtTanggalWita, LABEL_STATUS_SUPERVISI, WARNA_STATUS_SUPERVISI } from "@/modules/supervisi/status";

export const metadata = { title: "Supervisi Jurusan — Kajur" };

export default async function DashboardSupervisiKajur() {
  const pengguna = await wajibPeran("KAJUR");
  const semester = await db.semester.findFirst({ where: { aktif: true } });

  const [supervisiJurusan, tugasSaya] = semester
    ? await Promise.all([
        db.supervisi.findMany({
          where: {
            semesterId: semester.id,
            jurusanId: { in: pengguna.jurusanKajur },
            status: { not: "DIBATALKAN" },
            OR: [{ status: { not: "DRAF" } }, { penilaiId: pengguna.id }],
          },
          include: { jenis: true, subjek: { select: { nama: true } }, penilai: { select: { nama: true } }, hasil: true },
          orderBy: { mulai: "asc" },
        }),
        db.supervisi.findMany({
          where: { semesterId: semester.id, penilaiId: pengguna.id, status: { in: ["DIJADWALKAN", "DRAF"] } },
          include: { jenis: true, subjek: { select: { nama: true } }, pengampu: { include: { mapel: true, rombel: true } } },
          orderBy: { mulai: "asc" },
        }),
      ])
    : [[], []];

  const terlaksana = supervisiJurusan.filter((s) => s.status === "TERKUNCI");
  const terjadwal = supervisiJurusan.filter((s) => s.status === "DIJADWALKAN" || s.status === "DRAF");

  return (
    <>
      <JudulHalaman judul="Supervisi Program Keahlian" deskripsi="Ringkasan supervisi di jurusan Anda dan antrean penilaian yang harus dilakukan." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/supervisi/jadwal" className="tombol"><Ikon nama="jadwal" className="size-4" /> Jadwalkan Guru Jurusan</Link>
        <Link href="/supervisi/tugas" className="tombol-sekunder"><Ikon nama="centang" className="size-4" /> Semua Tugas Menilai</Link>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={tugasSaya.length} label="Antrean harus dinilai" warna="koral" />
        <KartuStatistik angka={terjadwal.length} label="Terjadwal jurusan" warna="biru" />
        <KartuStatistik angka={terlaksana.length} label="Selesai jurusan" warna="hijau" />
        <KartuStatistik angka={supervisiJurusan.length} label="Total sesi jurusan" warna="ungu" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Antrean penilaian Anda ({tugasSaya.length})</h2>
          {tugasSaya.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada jadwal penilaian yang menunggu.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {tugasSaya.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium">{t.subjek.nama} · {t.jenis.nama}</p>
                    <p className="text-xs text-slate-500">
                      {fmtTanggalWita(t.mulai)}, {fmtJamWita(t.mulai)}–{fmtJamWita(t.selesai)}
                      {t.pengampu ? ` · ${t.pengampu.mapel.nama} (${t.pengampu.rombel.nama})` : ""}
                    </p>
                  </div>
                  <Link href={`/supervisi/tugas/${t.id}/nilai`} className="tombol min-h-9 shrink-0 px-3 text-xs">
                    {t.status === "DRAF" ? "Lanjutkan" : "Nilai"}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Supervisi jurusan semester ini ({supervisiJurusan.length})</h2>
          {supervisiJurusan.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada supervisi di jurusan Anda.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {supervisiJurusan.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/supervisi/${s.id}`} className="font-medium text-brand-700 hover:underline">
                      {s.subjek.nama} · {s.jenis.nama}
                    </Link>
                    <p className="text-xs text-slate-500">{fmtTanggalWita(s.mulai)} · Penilai: {s.penilai.nama}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_SUPERVISI[s.status]}`}>
                    {s.status === "TERKUNCI" && s.hasil?.kategori ? s.hasil.kategori : LABEL_STATUS_SUPERVISI[s.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
