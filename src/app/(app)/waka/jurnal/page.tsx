import { wajibPeran } from "@/server/session";
import { DashboardRekapSekolah } from "@/components/rekap-jurnal-sekolah";

export const metadata = { title: "Rekap Jurnal & Pengganti — Waka" };

export default async function DashboardJurnalWaka({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; bulan?: string; semester?: string; jurusan?: string }>;
}) {
  await wajibPeran("WAKA_KURIKULUM");
  return (
    <DashboardRekapSekolah
      judul="Dashboard Jurnal Mengajar & Guru Pengganti"
      deskripsi="Kepatuhan jurnal, daftar belum diisi, rekap jam pengganti, kelas tanpa pengganti, dan tren ketidakhadiran (hanya hari efektif WITA)."
      sp={await searchParams}
      tampilPintasanWaka
    />
  );
}
