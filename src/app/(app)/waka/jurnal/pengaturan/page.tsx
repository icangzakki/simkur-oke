import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { bacaPengaturanJurnal } from "@/modules/jurnal/pengaturan";
import { aksiSimpanPengaturanJurnal } from "./actions";
import { FormPengaturanJurnal } from "./form";

export const metadata = { title: "Pengaturan Jurnal & Piket" };

export default async function HalamanPengaturanJurnal() {
  await wajibPeran("WAKA_KURIKULUM");
  const awal = await bacaPengaturanJurnal();
  return (
    <>
      <JudulHalaman judul="Pengaturan Jurnal & Guru Piket" deskripsi="Atur batas waktu pengisian, jendela penyuntingan guru, hari sekolah, dan izin Guru Piket." />
      <section className="kartu max-w-2xl">
        <FormPengaturanJurnal awal={awal} aksi={aksiSimpanPengaturanJurnal} />
      </section>
    </>
  );
}
