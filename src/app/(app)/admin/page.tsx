import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { BannerSambutan, KartuStatistik } from "@/components/ui";

export const metadata = { title: "Beranda Admin" };

export default async function BerandaAdmin() {
  const admin = await wajibPeran("ADMIN");
  const [akun, jurusan, mapel, rombel] = await Promise.all([db.pengguna.count(), db.jurusan.count(), db.mapel.count(), db.rombel.count()]);
  return (
    <>
      <BannerSambutan
        judul={`Halo, ${admin.nama}!`}
        deskripsi="Kelola akun pengguna dan data master sekolah. Admin tidak memiliki akses ke isi dokumen, penilaian, maupun jurnal."
        ctaLabel="Impor Data CSV"
        ctaHref="/admin/impor"
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuStatistik angka={akun} label="Akun" warna="biru" />
        <KartuStatistik angka={jurusan} label="Jurusan" warna="koral" />
        <KartuStatistik angka={mapel} label="Mata pelajaran" warna="hijau" />
        <KartuStatistik angka={rombel} label="Rombel" warna="ungu" />
      </div>
    </>
  );
}
