import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { dateKeYmd, formatTanggalLengkap, geserHari, tanggalWita, ymdKeDate } from "@/lib/wita";
import { bacaPengaturanJurnal } from "@/modules/jurnal/pengaturan";
import { aksiHapusPiket, aksiTambahPiket } from "./actions";
import { FormPiket } from "./form";

export const metadata = { title: "Jadwal Guru Piket" };

export default async function HalamanPiket() {
  await wajibPeran("WAKA_KURIKULUM");
  const hariIni = tanggalWita();
  const [pengaturan, guru, jadwal] = await Promise.all([
    bacaPengaturanJurnal(),
    db.guru.findMany({ where: { pengguna: { aktif: true } }, include: { pengguna: { select: { id: true, nama: true } } }, orderBy: { pengguna: { nama: "asc" } } }),
    db.piketJadwal.findMany({
      where: { tanggal: { gte: ymdKeDate(geserHari(hariIni, -7)) } },
      include: { pengguna: { select: { nama: true, email: true } } },
      orderBy: [{ tanggal: "asc" }, { pengguna: { nama: "asc" } }],
    }),
  ]);

  return (
    <>
      <JudulHalaman
        judul="Jadwal Guru Piket"
        deskripsi={`Izin Guru Piket berlaku otomatis HANYA pada tanggal bertugas (WITA). Saat ini izin piket menetapkan pengganti: ${pengaturan.piketBolehTetapkanPengganti ? "AKTIF" : "NONAKTIF"} (ubah di Pengaturan Jurnal).`}
      />
      <section className="kartu mb-4">
        <h2 className="mb-3 font-semibold">Tambah jadwal piket</h2>
        <FormPiket tanggalDefault={hariIni} guru={guru.map((g) => g.pengguna)} aksi={aksiTambahPiket} />
      </section>
      <section className="kartu">
        <h2 className="mb-3 font-semibold">Jadwal piket (7 hari lalu s.d. mendatang)</h2>
        {jadwal.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada jadwal piket.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabel">
              <thead><tr><th>Tanggal</th><th>Nama Guru</th><th /></tr></thead>
              <tbody>
                {jadwal.map((j) => {
                  const ymd = dateKeYmd(j.tanggal);
                  return (
                    <tr key={j.id}>
                      <td className="font-medium">
                        {formatTanggalLengkap(ymd)}
                        {ymd === hariIni && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Hari ini</span>}
                      </td>
                      <td>{j.pengguna.nama}</td>
                      <td className="text-right">
                        <form action={aksiHapusPiket.bind(null, j.id)}>
                          <button className="text-xs font-semibold text-rose-600 hover:underline">Hapus</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
