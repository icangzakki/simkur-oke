import { NextResponse } from "next/server";
import { getPengguna } from "@/server/session";
import { templateJadwalCsv } from "@/modules/jurnal/jadwal";

export async function GET() {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (!pengguna.peran.includes("WAKA_KURIKULUM")) return NextResponse.json({ galat: "Anda tidak punya akses." }, { status: 403 });

  return new NextResponse(templateJadwalCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="template-jadwal-pelajaran.csv"',
      "Cache-Control": "no-store",
    },
  });
}
