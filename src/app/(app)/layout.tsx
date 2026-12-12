import { signOut } from "@/auth";
import { KerangkaAplikasi } from "@/components/kerangka-aplikasi";
import { MENU, NAMA_PERAN } from "@/lib/menu";
import { formatTanggalLengkap, tanggalWita } from "@/lib/wita";
import { isPiketPadaTanggal } from "@/modules/jurnal/piket";
import { namaSemester } from "@/modules/perangkat-ajar/dashboard";
import { getSemesterAktif } from "@/server/cache";
import { wajibLogin } from "@/server/session";
import { redirect } from "next/navigation";

export default async function TataLetakAplikasi({ children }: { children: React.ReactNode }) {
  const pengguna = await wajibLogin();
  if (pengguna.wajibGantiPassword) redirect("/ganti-password");

  const hariIni = tanggalWita();
  const [piketHariIni, semesterAktif] = await Promise.all([
    !pengguna.peran.includes("WAKA_KURIKULUM") ? isPiketPadaTanggal(pengguna.id, hariIni) : Promise.resolve(false),
    getSemesterAktif(),
  ]);

  const menu = MENU.filter((m) => m.peran.some((r) => pengguna.peran.includes(r)));
  if (piketHariIni) {
    menu.unshift({ href: "/hari-ini", label: "Piket Hari Ini", ikon: "piket", peran: ["GURU"] });
  }

  const aksiUtama = pengguna.peran.includes("WAKA_KURIKULUM")
    ? { label: "Layar Hari Ini", href: "/hari-ini" }
    : pengguna.peran.includes("KEPSEK")
      ? { label: "Jadwal Supervisi", href: "/supervisi/jadwal" }
      : pengguna.peran.includes("KAJUR")
        ? { label: "Tugas Menilai", href: "/supervisi/tugas" }
        : pengguna.peran.includes("GURU")
          ? { label: "Isi Jurnal Hari Ini", href: "/guru/jurnal" }
          : { label: "Impor Data CSV", href: "/admin/impor" };

  async function keluar() {
    "use server";
    await signOut({ redirectTo: "/masuk" });
  }

  return (
    <KerangkaAplikasi
      menu={menu}
      nama={pengguna.nama}
      peran={[...pengguna.peran.map((r) => NAMA_PERAN[r]), ...(piketHariIni ? ["Piket Hari Ini"] : [])].join(" · ")}
      semesterLabel={semesterAktif ? namaSemester(semesterAktif) : "Belum aktif"}
      tanggalLengkap={formatTanggalLengkap(hariIni)}
      aksiUtama={aksiUtama}
      keluar={keluar}
    >
      {children}
    </KerangkaAplikasi>
  );
}
