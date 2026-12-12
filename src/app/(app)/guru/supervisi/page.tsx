import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import {
  fmtJamWita, fmtTanggalWita, LABEL_STATUS_RTL, LABEL_STATUS_SUPERVISI,
  rtlTerlambat, WARNA_STATUS_RTL, WARNA_STATUS_SUPERVISI,
} from "@/modules/supervisi/status";

export const metadata = { title: "Supervisi Saya" };

export default async function DashboardSupervisiGuru() {
  const pengguna = await wajibPeran("GURU");
  const semester = await db.semester.findFirst({ where: { aktif: true } });

  // Kerahasiaan ketat: query HANYA mengambil supervisi di mana pengguna adalah subjeknya,
  // dan TIDAK pernah memuat skor/draf yang belum dikunci.
  const daftar = semester
    ? await db.supervisi.findMany({
        where: { subjekId: pengguna.id, semesterId: semester.id, status: { not: "DIBATALKAN" } },
        include: {
          jenis: true,
          penilai: { select: { nama: true } },
          pengampu: { include: { mapel: true, rombel: true } },
          hasil: true,
          rtl: { orderBy: { tenggat: "asc" } },
        },
        orderBy: { mulai: "desc" },
      })
    : [];

  const jadwal = daftar.filter((s) => s.status === "DIJADWALKAN" || s.status === "DRAF");
  const selesai = daftar.filter((s) => s.status === "TERKUNCI");
  const rtlAktif = selesai.flatMap((s) => s.rtl.map((r) => ({ ...r, jenisNama: s.jenis.nama }))).filter((r) => r.status !== "TERVERIFIKASI");

  return (
    <>
      <JudulHalaman judul="Supervisi Saya" deskripsi="Jadwal, hasil terkunci, catatan, dan rencana tindak lanjut milik Anda sendiri." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={jadwal.length} label="Jadwal mendatang" warna="biru" />
        <KartuStatistik angka={selesai.length} label="Hasil tersedia" warna="hijau" />
        <KartuStatistik angka={rtlAktif.length} label="RTL aktif" warna="koral" />
        <KartuStatistik angka={rtlAktif.filter((r) => rtlTerlambat(r.status, r.tenggat)).length} label="RTL lewat tenggat" warna="ungu" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Jadwal supervisi Anda ({jadwal.length})</h2>
          {jadwal.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada jadwal supervisi untuk Anda.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {jadwal.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium">{s.jenis.nama}</p>
                    <p className="text-xs text-slate-500">
                      {fmtTanggalWita(s.mulai)}, {fmtJamWita(s.mulai)}–{fmtJamWita(s.selesai)} · Penilai: {s.penilai.nama}
                      {s.pengampu ? ` · ${s.pengampu.mapel.nama} (${s.pengampu.rombel.nama})` : ""}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_SUPERVISI.DIJADWALKAN}`}>
                    Terjadwal
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu">
          <h2 className="mb-3 font-semibold">Hasil & Catatan Supervisi ({selesai.length})</h2>
          {selesai.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada hasil supervisi yang diterbitkan.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {selesai.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/supervisi/${s.id}`} className="font-medium text-brand-700 hover:underline">
                      {s.jenis.nama} · {fmtTanggalWita(s.mulai)}
                    </Link>
                    <p className="text-xs text-slate-500">
                      Penilai: {s.penilai.nama} · Skor: {s.hasil?.skorAkhir ? Number(s.hasil.skorAkhir).toFixed(2) : "-"} ({s.hasil?.kategori ?? "-"})
                    </p>
                  </div>
                  <Link href={`/supervisi/${s.id}`} className="tombol-sekunder min-h-9 px-3 text-xs">Buka</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="kartu mt-4">
        <h2 className="mb-3 font-semibold">Rencana Tindak Lanjut (RTL) Anda ({rtlAktif.length} aktif)</h2>
        {rtlAktif.length === 0 ? (
          <p className="text-sm text-slate-500">Tidak ada tindak lanjut yang perlu diperbarui.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {rtlAktif.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{r.uraian}</p>
                  <p className="text-xs text-slate-500">
                    {r.jenisNama} · Tenggat: {fmtTanggalWita(r.tenggat)}
                    {rtlTerlambat(r.status, r.tenggat) && <span className="ml-1.5 font-bold text-rose-600">(Terlambat)</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_RTL[r.status]}`}>{LABEL_STATUS_RTL[r.status]}</span>
                  <Link href={`/supervisi/${r.supervisiId}`} className="tombol min-h-9 px-3 text-xs">Perbarui progres</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
