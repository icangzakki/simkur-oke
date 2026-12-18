import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getPengguna } from "@/server/session";
import { ambilIpKlien } from "@/server/ip";
import { bacaBerkas, berkasAda } from "@/server/storage";
import { muatKewajibanBerhak } from "@/modules/perangkat-ajar/akses";
import { bolehAksesPerangkatUntukSupervisi } from "@/modules/supervisi/integrasi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tidakAda = () => NextResponse.json({ galat: "Berkas tidak ditemukan." }, { status: 404 });

export async function GET(req: Request, { params }: { params: Promise<{ versiId: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });

  const versiId = Number((await params).versiId);
  if (!Number.isInteger(versiId)) return tidakAda();

  const versi = await db.versiDokumen.findUnique({ where: { id: versiId } });
  if (!versi) return tidakAda();

  // Otorisasi: pemilik, Kajur jurusan terkait, Waka, Kepsek, atau penilai supervisi Administrasi aktif.
  // Admin tidak pernah lolos. Jika tidak berhak, jawab 404 agar keberadaan berkas tidak bocor.
  let berhak = Boolean(await muatKewajibanBerhak(db, pengguna, versi.kewajibanId));
  if (!berhak) {
    const info = await db.kewajiban.findUnique({
      where: { id: versi.kewajibanId },
      select: { pengampu: { select: { guruId: true, semesterId: true } } },
    });
    if (info) {
      berhak = await bolehAksesPerangkatUntukSupervisi(pengguna, info.pengampu.guruId, info.pengampu.semesterId);
    }
  }
  if (!berhak) return tidakAda();

  if (!(await berkasAda(versi.kunciPenyimpanan))) return tidakAda();
  let aliran: ReturnType<typeof bacaBerkas>;
  try {
    aliran = bacaBerkas(versi.kunciPenyimpanan);
  } catch {
    return tidakAda();
  }
  await db.logAksesBerkas.create({ data: { versiId, penggunaId: pengguna.id, ip: ambilIpKlien(req.headers) } });

  const nama = encodeURIComponent(versi.namaAsli);
  return new NextResponse(Readable.toWeb(aliran) as ReadableStream, {
    headers: {
      "Content-Type": versi.mime,
      "Content-Length": String(versi.ukuranByte),
      "Content-Disposition": `attachment; filename*=UTF-8''${nama}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
