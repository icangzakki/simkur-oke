import { redirect } from "next/navigation";
import { getPengguna } from "@/server/session";
import { berandaUntuk } from "@/lib/beranda";

export default async function Root() {
  const pengguna = await getPengguna();
  if (!pengguna) redirect("/masuk");
  redirect(berandaUntuk(pengguna.peran));
}
