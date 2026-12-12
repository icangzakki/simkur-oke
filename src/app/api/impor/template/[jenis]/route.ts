import { NextResponse } from "next/server";
import { getPengguna } from "@/server/session";
import { JENIS_IMPOR, templateCsv, type JenisImpor } from "@/server/impor/jenis";

export async function GET(_: Request, { params }: { params: Promise<{ jenis: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (!pengguna.peran.includes("ADMIN")) return NextResponse.json({ galat: "Anda tidak punya akses." }, { status: 403 });

  const { jenis } = await params;
  if (!(JENIS_IMPOR as readonly string[]).includes(jenis)) return NextResponse.json({ galat: "Jenis data tidak dikenal." }, { status: 404 });

  return new NextResponse(templateCsv(jenis as JenisImpor), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="template-${jenis}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
