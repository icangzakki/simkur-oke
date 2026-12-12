import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { bacaPengaturanSupervisi } from "@/modules/supervisi/pengaturan";
import { aksiSimpanPengaturan } from "./actions";
import { FormPengaturan } from "./form";

export const metadata = { title: "Pengaturan Supervisi" };

export default async function HalamanPengaturanSupervisi() {
  await wajibPeran("WAKA_KURIKULUM");
  const awal = await bacaPengaturanSupervisi();
  return (
    <>
      <JudulHalaman judul="Pengaturan Supervisi" deskripsi="Satu tempat untuk aturan kewenangan Waka, skala penilaian, dan ambang kategori hasil." />
      <section className="kartu max-w-2xl">
        <FormPengaturan awal={awal} aksi={aksiSimpanPengaturan} />
      </section>
    </>
  );
}
