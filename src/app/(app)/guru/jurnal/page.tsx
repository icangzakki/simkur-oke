import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { Ikon } from "@/components/ikon";
import { dateKeYmd, formatTanggalLengkap, formatTanggalSingkat, tanggalWita, ymdKeDate } from "@/lib/wita";
import { ambilSlotTanggal } from "@/modules/jurnal/jadwal";
import { daftarSlotBelumDiisiGuru } from "@/modules/jurnal/jurnal";
import { statusHari } from "@/modules/jurnal/kalender";
import { LABEL_JENIS_HARI, WARNA_JENIS_HARI } from "@/modules/jurnal/status";
import { aksiResponsPengganti } from "./actions";
import { KartuTugasPengganti } from "./tugas-pengganti";

export const metadata = { title: "Jurnal Mengajar Hari Ini" };

export default async function HalamanJurnalGuru() {
  const guru = await wajibPeran("GURU");
  const hariIni = tanggalWita();
  const semester = await db.semester.findFirst({ where: { aktif: true } });

  if (!semester) {
    return <><JudulHalaman judul="Jurnal Mengajar" /><p className="kartu text-sm">Belum ada semester aktif.</p></>;
  }

  const [infoHari, jadwalHariIni, jurnalHariIni, tugasMenunggu, tugasDikonfirmasi, belumDiisi] = await Promise.all([
    statusHari(semester.id, hariIni),
    ambilSlotTanggal(semester.id, hariIni, { guruId: guru.id }),
    db.jurnal.findMany({
      where: { tanggal: ymdKeDate(hariIni), OR: [{ guruPengisiId: guru.id }, { guruTerjadwalId: guru.id }] },
    }),
    db.penugasanPengganti.findMany({
      where: { guruPenggantiId: guru.id, status: "MENUNGGU_KONFIRMASI", tanggal: { gte: ymdKeDate(hariIni) } },
      include: {
        berhalanganJam: {
          include: {
            berhalangan: { select: { tugasSiswa: true, guru: { include: { pengguna: { select: { nama: true } } } } } },
            jadwalSlot: { include: { mapel: true, rombel: true } },
          },
        },
      },
      orderBy: [{ tanggal: "asc" }, { jamKe: "asc" }],
    }),
    db.penugasanPengganti.findMany({
      where: { guruPenggantiId: guru.id, status: "DIKONFIRMASI", tanggal: ymdKeDate(hariIni) },
      include: {
        berhalanganJam: {
          include: {
            berhalangan: { select: { tugasSiswa: true, guru: { include: { pengguna: { select: { nama: true } } } } } },
            jadwalSlot: { include: { mapel: true, rombel: true } },
          },
        },
        jurnal: true,
      },
      orderBy: { jamKe: "asc" },
    }),
    daftarSlotBelumDiisiGuru(guru.id, semester.id),
  ]);

  const jurnalBySlot = new Map(jurnalHariIni.map((j) => [j.jadwalSlotId, j]));

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <JudulHalaman judul="Jurnal Mengajar" deskripsi={formatTanggalLengkap(hariIni)} />
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${WARNA_JENIS_HARI[infoHari.jenis]}`}>
          {LABEL_JENIS_HARI[infoHari.jenis]}{infoHari.keterangan ? ` · ${infoHari.keterangan}` : ""}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/guru/berhalangan" className="tombol-sekunder"><Ikon nama="berhalangan" className="size-4" /> Lapor Berhalangan</Link>
        <Link href="/guru/jurnal/rekap" className="tombol-sekunder"><Ikon nama="rekap" className="size-4" /> Rekap Bulanan Saya</Link>
      </div>

      {/* Tugas pengganti menunggu konfirmasi */}
      {tugasMenunggu.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-amber-900">Permintaan Guru Pengganti ({tugasMenunggu.length})</h2>
          {tugasMenunggu.map((t) => {
            const sl = t.berhalanganJam.jadwalSlot;
            const label = `${formatTanggalSingkat(dateKeYmd(t.tanggal))} · Jam ke-${t.jamKe} (${t.jamMulai}–${t.jamSelesai}) · ${sl.rombel.nama} · ${sl.mapel.nama} (menggantikan ${t.berhalanganJam.berhalangan.guru.pengguna.nama})`;
            return (
              <KartuTugasPengganti
                key={t.id}
                label={label}
                tugasSiswa={t.berhalanganJam.berhalangan.tugasSiswa}
                aksi={aksiResponsPengganti.bind(null, t.id)}
              />
            );
          })}
        </section>
      )}

      {/* Tugas pengganti hari ini yang sudah dikonfirmasi */}
      {tugasDikonfirmasi.length > 0 && (
        <section className="kartu border-l-4 border-brand-500">
          <h2 className="mb-2 font-semibold text-brand-700">Jam Mengajar sebagai Pengganti Hari Ini ({tugasDikonfirmasi.length})</h2>
          <ul className="divide-y divide-slate-100">
            {tugasDikonfirmasi.map((t) => {
              const sl = t.berhalanganJam.jadwalSlot;
              const j = t.jurnal;
              const selesai = j?.status === "TERKIRIM";
              return (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">{t.jamMulai}–{t.jamSelesai} · {sl.rombel.nama} · {sl.mapel.nama}</p>
                    <p className="text-xs text-slate-500">Menggantikan {t.berhalanganJam.berhalangan.guru.pengguna.nama}</p>
                  </div>
                  <Link
                    href={selesai && j ? `/jurnal/${j.id}` : `/guru/jurnal/isi/${sl.id}?tanggal=${hariIni}`}
                    className={selesai ? "tombol-sekunder min-h-10 px-3 text-xs" : "tombol min-h-10 px-3 text-xs"}
                  >
                    {selesai ? "✓ Terkirim" : "Isi Jurnal ›"}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Jam mengajar reguler hari ini */}
      <section className="kartu">
        <h2 className="mb-2 font-semibold">Jam Mengajar Hari Ini</h2>
        {infoHari.jenis !== "EFEKTIF" ? (
          <p className="text-sm text-slate-500">Hari ini bukan hari efektif belajar ({LABEL_JENIS_HARI[infoHari.jenis]}). Tidak ada kewajiban mengisi jurnal.</p>
        ) : jadwalHariIni.slot.length === 0 ? (
          <p className="text-sm text-slate-500">Anda tidak memiliki jam mengajar terjadwal hari ini.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {jadwalHariIni.slot.map((sl) => {
              const j = jurnalBySlot.get(sl.id);
              const selesai = j?.status === "TERKIRIM";
              const draf = j?.status === "DRAF";
              return (
                <li key={sl.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">{sl.jamMulai}–{sl.jamSelesai} · {sl.rombel.nama} · {sl.mapel.nama}</p>
                    <p className="text-xs text-slate-500">Jam ke-{sl.jamKe}{sl.ruang ? ` · ${sl.ruang}` : ""}</p>
                  </div>
                  <Link
                    href={selesai && j ? `/jurnal/${j.id}` : `/guru/jurnal/isi/${sl.id}?tanggal=${hariIni}`}
                    className={selesai ? "tombol-sekunder min-h-10 px-3 text-xs text-emerald-700" : "tombol min-h-10 px-3 text-xs"}
                  >
                    {selesai ? "✓ Terkirim" : draf ? "Lanjut Draf ›" : "Isi Jurnal ›"}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Daftar jam lewat yang belum diisi (hanya hari efektif) */}
      <section className="kartu">
        <h2 className="mb-2 font-semibold text-rose-700">Belum Diisi ({belumDiisi.length})</h2>
        {belumDiisi.length === 0 ? (
          <p className="text-sm text-slate-500">Semua jurnal pada hari efektif sebelumnya sudah lengkap. Terima kasih!</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {belumDiisi.slice(0, 20).map((b) => (
              <li key={`${b.tanggal}-${b.jadwalSlotId}`} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-medium">
                    {formatTanggalSingkat(b.tanggal)} · {b.rombel} · {b.mapel}
                    {b.sebagaiPengganti && <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-800">Pengganti</span>}
                  </p>
                  <p className="text-xs text-slate-500">Jam ke-{b.jamKe} ({b.jamMulai}–{b.jamSelesai})</p>
                </div>
                <Link href={`/guru/jurnal/isi/${b.jadwalSlotId}?tanggal=${b.tanggal}`} className="tombol min-h-9 shrink-0 px-3 text-xs">
                  Isi sekarang
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
