import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { getSemesterAktif } from "@/server/cache";
import { wajibLogin } from "@/server/session";
import { JudulHalaman, KartuStatistik } from "@/components/ui";
import { formatTanggalLengkap, tanggalWita, validYmd } from "@/lib/wita";
import { ambilBerhalanganTanggal, cariGuruKosongBanyak } from "@/modules/jurnal/berhalangan";
import { statusHari } from "@/modules/jurnal/kalender";
import { bacaPengaturanJurnal } from "@/modules/jurnal/pengaturan";
import { isPiketPadaTanggal } from "@/modules/jurnal/piket";
import { LABEL_JENIS_HARI, LABEL_KATEGORI_BERHALANGAN, LABEL_STATUS_JAM, WARNA_JENIS_HARI, WARNA_STATUS_JAM } from "@/modules/jurnal/status";
import { aksiBatalkanJam, aksiCatatMendadak, aksiTanpaPengganti, aksiTetapkanPengganti } from "./actions";
import { FormCatatMendadak, PanelPilihPengganti } from "./panel-hari-ini";

export const metadata = { title: "Hari Ini — Piket & Pengganti" };

export default async function HalamanHariIni({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  const pengguna = await wajibLogin();
  const hariIni = tanggalWita();
  const adalahWaka = pengguna.peran.includes("WAKA_KURIKULUM");
  const piketHariIni = await isPiketPadaTanggal(pengguna.id, hariIni);

  // Penegakan ketat: di luar hari bertugas, Guru Piket tidak punya akses.
  if (!adalahWaka && !piketHariIni) redirect("/403");

  const sp = await searchParams;
  // Waka boleh melihat tanggal lain; Guru Piket ketat hanya tanggal tugasnya hari ini.
  const tanggal = adalahWaka && sp.tanggal && validYmd(sp.tanggal) ? sp.tanggal : hariIni;

  const [semester, pengaturan, daftarJam, semuaGuru] = await Promise.all([
    getSemesterAktif(),
    bacaPengaturanJurnal(),
    ambilBerhalanganTanggal(pengguna, tanggal),
    db.guru.findMany({ where: { pengguna: { aktif: true } }, include: { pengguna: { select: { id: true, nama: true } } }, orderBy: { pengguna: { nama: "asc" } } }),
  ]);

  const infoHari = semester ? await statusHari(semester.id, tanggal) : null;
  const bolehTetapkan = adalahWaka || (piketHariIni && pengaturan.piketBolehTetapkanPengganti && tanggal === hariIni);

  const butuhTindakan = daftarJam.filter((d) => d.status === "MENUNGGU_PENGGANTI" || d.status === "DILAPORKAN");
  const tungguKonfirmasi = daftarJam.filter((d) => d.status === "PENGGANTI_DITETAPKAN");
  const beres = daftarJam.filter((d) => d.status === "PENGGANTI_KONFIRMASI" || d.status === "TERLAKSANA" || d.status === "TANPA_PENGGANTI");
  const guruUnik = new Set(daftarJam.map((d) => d.guruId)).size;

  // Batch: 6 query tetap untuk seluruh jam kosong hari ini (tanpa N+1)
  const slotButuhKandidat = bolehTetapkan
    ? daftarJam.filter((d) => d.status === "MENUNGGU_PENGGANTI" || d.status === "DILAPORKAN" || d.status === "PENGGANTI_DITETAPKAN").map((d) => d.slotId)
    : [];
  const kandidatPerSlot = await cariGuruKosongBanyak(tanggal, slotButuhKandidat);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <JudulHalaman
          judul={adalahWaka ? "Layar Hari Ini — Guru Berhalangan & Pengganti" : "Tugas Guru Piket Hari Ini"}
          deskripsi={formatTanggalLengkap(tanggal)}
        />
        {infoHari && (
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${WARNA_JENIS_HARI[infoHari.jenis]}`}>
            {LABEL_JENIS_HARI[infoHari.jenis]}
          </span>
        )}
      </div>

      {adalahWaka && (
        <form className="kartu flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="t" className="label">Pilih tanggal (WITA)</label>
            <input id="t" name="tanggal" type="date" defaultValue={tanggal} className="input" />
          </div>
          <button className="tombol">Tampilkan</button>
        </form>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={guruUnik} label="Guru berhalangan" warna="biru" />
        <KartuStatistik angka={butuhTindakan.length} label="Kelas berpotensi kosong" warna="koral" />
        <KartuStatistik angka={tungguKonfirmasi.length} label="Menunggu konfirmasi" warna="ungu" />
        <KartuStatistik angka={beres.length} label="Sudah teratasi" warna="hijau" />
      </div>

      <section className="kartu">
        <h2 className="mb-3 font-semibold">Catat Ketidakhadiran Mendadak</h2>
        <FormCatatMendadak
          tanggal={tanggal}
          guru={semuaGuru.map((g) => g.pengguna)}
          adalahWaka={adalahWaka}
          aksi={aksiCatatMendadak}
        />
      </section>

      <section className="kartu space-y-3">
        <h2 className="font-semibold">Jam Pelajaran Terdampak ({daftarJam.length})</h2>
        {daftarJam.length === 0 ? (
          <p className="text-sm text-slate-500">Tidak ada guru berhalangan yang tercatat pada tanggal ini.</p>
        ) : (
          <ul className="space-y-3">
            {daftarJam.map((d) => {
              const bisaAtur = bolehTetapkan && (d.status === "MENUNGGU_PENGGANTI" || d.status === "DILAPORKAN" || d.status === "PENGGANTI_DITETAPKAN");
              return (
                <li key={d.jamId} className="rounded-2xl border border-slate-200 p-3.5 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-navy-800">
                        Jam ke-{d.jamKe} ({d.jamMulai}–{d.jamSelesai}) · {d.rombel} · {d.mapel}
                      </p>
                      <p className="text-xs text-slate-600">
                        Guru: <b>{d.guruNama}</b> · Kategori: <b>{LABEL_KATEGORI_BERHALANGAN[d.kategori]}</b>
                        {d.mendadak && " · (Mendadak)"}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_JAM[d.status]}`}>
                      {LABEL_STATUS_JAM[d.status]}
                    </span>
                  </div>

                  {d.tugasSiswa && (
                    <p className="mt-2 rounded-lg bg-brand-50 p-2 text-xs text-brand-700">
                      <b>Tugas/materi titipan:</b> {d.tugasSiswa}
                    </p>
                  )}

                  {/* Uraian & lampiran HANYA pernah terisi untuk Waka (selalu null untuk Piket) */}
                  {d.uraian && (
                    <p className="mt-1.5 rounded-lg bg-slate-50 p-2 text-xs text-slate-700">
                      <b>Uraian alasan (sensitif):</b> {d.uraian}
                    </p>
                  )}
                  {d.adaLampiran && (
                    <p className="mt-1 text-xs">
                      <a href={`/api/berhalangan/${d.berhalanganId}/lampiran`} className="font-semibold text-brand-600 hover:underline">
                        ⬇ Unduh lampiran ({d.lampiranNama ?? "berkas"})
                      </a>
                    </p>
                  )}

                  {d.pengganti && (
                    <p className="mt-2 text-xs text-slate-700">
                      Pengganti ditetapkan: <b>{d.pengganti.nama}</b> ({d.pengganti.status === "DIKONFIRMASI" ? "Sudah konfirmasi ✓" : "Menunggu konfirmasi"})
                    </p>
                  )}
                  {d.status === "TANPA_PENGGANTI" && d.catatanKeputusan && (
                    <p className="mt-1 text-xs text-violet-700">Keputusan: {d.catatanKeputusan}</p>
                  )}

                  {bisaAtur && (
                    <PanelPilihPengganti
                      kandidat={kandidatPerSlot.get(d.slotId) ?? []}
                      aksiTetapkan={aksiTetapkanPengganti.bind(null, d.jamId)}
                      aksiTanpa={aksiTanpaPengganti.bind(null, d.jamId)}
                    />
                  )}
                  {!bolehTetapkan && (d.status === "MENUNGGU_PENGGANTI" || d.status === "DILAPORKAN") && (
                    <p className="mt-2 text-xs text-slate-500">Izin penetapan pengganti oleh Guru Piket sedang dinonaktifkan Waka.</p>
                  )}

                  {d.status !== "TERLAKSANA" && (
                    <form action={aksiBatalkanJam.bind(null, d.jamId)} className="mt-2">
                      <button className="text-xs text-slate-500 hover:text-rose-600 hover:underline">Batalkan laporan jam ini</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
