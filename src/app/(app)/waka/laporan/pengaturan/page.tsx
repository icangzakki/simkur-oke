import Link from "next/link";
import { wajibPeran } from "@/server/session";
import { db } from "@/server/db";
import { JudulHalaman } from "@/components/ui";
import { bacaPengaturanDokumen } from "@/modules/laporan/pengaturan";
import { pratinjauNomorBerikutnya } from "@/modules/laporan/penomoran";
import { FormPengaturanDokumen } from "./form-pengaturan";

export const metadata = { title: "Pengaturan Dokumen & Kop Sekolah" };

export default async function HalamanPengaturanDokumen({
  searchParams,
}: {
  searchParams: Promise<{ ta?: string }>;
}) {
  await wajibPeran("WAKA_KURIKULUM");
  const sp = await searchParams;
  const tahunAjaranList = await db.tahunAjaran.findMany({ orderBy: [{ aktif: "desc" }, { id: "desc" }] });
  const taDipilih =
    (sp.ta ? tahunAjaranList.find((t) => t.id === Number(sp.ta)) : null) ??
    tahunAjaranList.find((t) => t.aktif) ??
    tahunAjaranList[0];

  const [pengaturan, jurusanList] = await Promise.all([
    bacaPengaturanDokumen(taDipilih?.id),
    db.jurusan.findMany({ orderBy: { nama: "asc" }, select: { id: true, kode: true, nama: true } }),
  ]);

  const contohNomor = await pratinjauNomorBerikutnya(
    "PA_GURU",
    pengaturan.kodeSekolah,
    pengaturan.polaNomor,
    pengaturan.resetNomor,
  );

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link href="/laporan" className="text-xs font-semibold text-brand-700 hover:underline">
          ← Kembali ke Pusat Laporan
        </Link>
        {tahunAjaranList.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {tahunAjaranList.map((ta) => (
              <Link
                key={ta.id}
                href={`/waka/laporan/pengaturan?ta=${ta.id}`}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  ta.id === pengaturan.tahunAjaranId ? "bg-brand-600 text-white" : "bg-white text-[#5a5678] border border-[#e3e0f2]"
                }`}
              >
                {ta.nama}
              </Link>
            ))}
          </div>
        )}
      </div>
      <JudulHalaman
        judul="Pengaturan Dokumen & Kop Sekolah"
        deskripsi="Atur kop sekolah, logo, penandatangan (Kepsek, Waka, Kajur) per tahun ajaran, pola penomoran otomatis, kertas, margin, dan font resmi. Dokumen lama yang sudah terbit tetap memakai data saat diterbitkan."
      />
      <FormPengaturanDokumen awal={pengaturan} jurusans={jurusanList} contohNomor={contohNomor} />
    </>
  );
}
