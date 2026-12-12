import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { BarProgres } from "@/components/lencana";
import { NAMA_PERAN } from "@/lib/menu";
import { persen } from "@/modules/perangkat-ajar/dashboard";
import { fmtJamWita, fmtTanggalWita } from "@/modules/supervisi/status";

export const metadata = { title: "Supervisi — Kepala Sekolah" };

export default async function DashboardSupervisiKepsek() {
  const kepsek = await wajibPeran("KEPSEK");
  const semester = await db.semester.findFirst({ where: { aktif: true } });

  const [semua, antreanSaya] = semester
    ? await Promise.all([
        db.supervisi.findMany({
          where: { semesterId: semester.id, status: { not: "DIBATALKAN" } },
          include: { hasil: true, jurusan: true, subjek: { select: { nama: true } }, jenis: true },
          orderBy: { mulai: "desc" },
        }),
        db.supervisi.findMany({
          where: { semesterId: semester.id, penilaiId: kepsek.id, status: { in: ["DIJADWALKAN", "DRAF"] } },
          include: { subjek: { select: { nama: true } }, jenis: true },
          orderBy: { mulai: "asc" },
        }),
      ])
    : [[], []];

  const terlaksana = semua.filter((s) => s.status === "TERKUNCI");
  const terjadwal = semua.filter((s) => s.status === "DIJADWALKAN" || s.status === "DRAF");
  const kategori = new Map<string, number>();
  for (const s of terlaksana) {
    const k = s.hasil?.kategori ?? "Lainnya";
    kategori.set(k, (kategori.get(k) ?? 0) + 1);
  }

  return (
    <>
      <JudulHalaman judul="Dashboard Supervisi — Kepala Sekolah" deskripsi="Ringkasan supervisi seluruh sekolah dan antrean penilaian Waka & Kajur." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/supervisi/jadwal" className="tombol"><Ikon nama="jadwal" className="size-4" /> Jadwalkan Supervisi Waka / Kajur</Link>
        <Link href="/supervisi/tugas" className="tombol-sekunder"><Ikon nama="centang" className="size-4" /> Semua Tugas Menilai</Link>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={antreanSaya.length} label="Antrean nilai Waka/Kajur" warna="ungu" />
        <KartuStatistik angka={terjadwal.length} label="Terjadwal sekolah" warna="biru" />
        <KartuStatistik angka={terlaksana.length} label="Terlaksana sekolah" warna="hijau" />
        <KartuStatistik angka={semua.length} label="Total sesi semester ini" warna="koral" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Antrean penilaian Waka & Kajur ({antreanSaya.length})</h2>
          {antreanSaya.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada antrean penilaian untuk Anda.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {antreanSaya.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium">{a.subjek.nama} ({NAMA_PERAN[a.peranSubjek]})</p>
                    <p className="text-xs text-slate-500">{a.jenis.nama} · {fmtTanggalWita(a.mulai)}, {fmtJamWita(a.mulai)}–{fmtJamWita(a.selesai)}</p>
                  </div>
                  <Link href={`/supervisi/tugas/${a.id}/nilai`} className="tombol min-h-9 shrink-0 px-3 text-xs">
                    {a.status === "DRAF" ? "Lanjutkan" : "Nilai"}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Distribusi kategori hasil sekolah</h2>
          {terlaksana.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada hasil terkunci.</p>
          ) : (
            <ul className="space-y-3">
              {[...kategori.entries()].map(([kat, n]) => (
                <li key={kat}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{kat}</span>
                    <span className="text-slate-500">{n} supervisi</span>
                  </div>
                  <BarProgres persen={persen(n, terlaksana.length)} warna="bg-emerald-500" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
