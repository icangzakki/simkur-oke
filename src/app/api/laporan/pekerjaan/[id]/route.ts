import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getPengguna } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (pengguna.peran.every((r) => r === "ADMIN")) {
    return NextResponse.json({ galat: "Tidak memiliki akses." }, { status: 403 });
  }

  const { id } = await params;
  if (!RE_UUID.test(id)) return NextResponse.json({ galat: "Pekerjaan tidak ditemukan." }, { status: 404 });

  const pekerjaan = await db.laporanPekerjaan.findUnique({
    where: { id },
    include: { laporanTerbit: { select: { id: true, nomorResmi: true, versiRevisi: true, status: true } } },
  });
  if (!pekerjaan || pekerjaan.dibuatOleh !== pengguna.id) {
    return NextResponse.json({ galat: "Pekerjaan tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    id: pekerjaan.id,
    status: pekerjaan.status,
    format: pekerjaan.format,
    mode: pekerjaan.mode,
    namaBerkas: pekerjaan.namaBerkas,
    ukuranByte: pekerjaan.ukuranByte,
    galat: pekerjaan.galat,
    laporanTerbit: pekerjaan.laporanTerbit,
  });
}
