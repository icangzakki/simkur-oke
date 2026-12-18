import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getPengguna } from "@/server/session";
import { ambilIpKlien } from "@/server/ip";
import { bacaBerkas, berkasAda } from "@/server/storage";
import { bolehUnduhLaporanTerbit, catatLogUnduh } from "@/modules/laporan/mesin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tidakAda = () => NextResponse.json({ galat: "Dokumen terbit tidak ditemukan." }, { status: 404 });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });

  const { id } = await params;
  if (!RE_UUID.test(id)) return tidakAda();

  const dok = await db.laporanTerbit.findUnique({ where: { id } });
  if (!dok) return tidakAda();

  // Penegakan hak akses ketat di server (Admin/Guru lain/Kajur lintas jurusan/Kajur pada uraian sensitif -> 404)
  if (!bolehUnduhLaporanTerbit(pengguna, dok)) return tidakAda();
  if (!(await berkasAda(dok.kunciPdf))) return tidakAda();

  let aliran: ReturnType<typeof bacaBerkas>;
  try {
    aliran = bacaBerkas(dok.kunciPdf);
  } catch {
    return tidakAda();
  }

  const ip = ambilIpKlien(req.headers);
  await catatLogUnduh({
    aksi: "UNDUH_TERBIT",
    kodeLaporan: dok.kodeLaporan,
    format: "PDF",
    laporanTerbitId: dok.id,
    pengguna,
    ip,
  });

  const nama = encodeURIComponent(dok.namaBerkas);
  return new NextResponse(Readable.toWeb(aliran) as ReadableStream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(dok.ukuranByte),
      "Content-Disposition": `attachment; filename*=UTF-8''${nama}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
