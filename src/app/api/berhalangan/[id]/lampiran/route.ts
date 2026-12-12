import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getPengguna } from "@/server/session";
import { bacaBerkas, berkasAda } from "@/server/storage";
import { bolehLihatSensitifBerhalangan } from "@/modules/jurnal/berhalangan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tidakAda = () => NextResponse.json({ galat: "Lampiran tidak ditemukan." }, { status: 404 });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });

  const id = Number((await params).id);
  if (!Number.isInteger(id)) return tidakAda();

  const b = await db.berhalangan.findUnique({ where: { id } });
  if (!b || !b.lampiranKunci || !b.lampiranMime || !b.lampiranNama) return tidakAda();

  // Ketat: HANYA guru pemilik, Waka, dan Kepsek. Kajur, Piket, Guru lain, dan Admin → 404.
  if (!bolehLihatSensitifBerhalangan(pengguna, b.guruId)) return tidakAda();

  if (!(await berkasAda(b.lampiranKunci))) return tidakAda();
  let aliran: ReturnType<typeof bacaBerkas>;
  try {
    aliran = bacaBerkas(b.lampiranKunci);
  } catch {
    return tidakAda();
  }

  return new NextResponse(Readable.toWeb(aliran) as ReadableStream, {
    headers: {
      "Content-Type": b.lampiranMime,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(b.lampiranNama)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
