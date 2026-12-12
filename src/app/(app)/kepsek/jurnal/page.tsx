import { wajibPeran } from "@/server/session";
import { DashboardRekapSekolah } from "@/components/rekap-jurnal-sekolah";

export const metadata = { title: "Ringkasan Jurnal — Kepala Sekolah" };

export default async function DashboardJurnalKepsek({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; bulan?: string; semester?: string; jurusan?: string }>;
}) {
  await wajibPeran("KEPSEK");
  return (
    <DashboardRekapSekolah
      judul="Ringkasan Jurnal & Kehadiran Mengajar"
      deskripsi="Rekap sekolah pada hari efektif belajar (baca saja)."
      sp={await searchParams}
      tampilPintasanWaka={false}
    />
  );
}
