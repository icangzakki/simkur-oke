import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getPengguna } from "@/server/session";
import { ambilIpKlien } from "@/server/ip";
import { bacaBerkas, berkasAda } from "@/server/storage";
import { catatLogUnduh } from "@/modules/laporan/mesin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tidakAda = () => NextResponse.json({ galat: "Dokumen tidak ditemukan." }, { status: 404 });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (pengguna.peran.every((r) => r === "ADMIN")) return tidakAda();

  const { id } = await params;
  if (!RE_UUID.test(id)) return tidakAda();

  const p = await db.laporanPekerjaan.findUnique({ where: { id } });
  // Hanya pembuat pekerjaan yang boleh mengunduh draf hasil pekerjaannya sendiri
  if (!p || p.dibuatOleh !== pengguna.id || p.status !== "SIAP" || !p.kunciBerkas) return tidakAda();
  if (p.kedaluwarsaAt && p.kedaluwarsaAt < new Date()) {
    return NextResponse.json({ galat: "Berkas draf sudah kedaluwarsa. Silakan buat ulang dokumen." }, { status: 410 });
  }
  if (!(await berkasAda(p.kunciBerkas))) return tidakAda();

  let aliran: ReturnType<typeof bacaBerkas>;
  try {
    aliran = bacaBerkas(p.kunciBerkas);
  } catch {
    return tidakAda();
  }

  const ip = ambilIpKlien(req.headers);
  await catatLogUnduh({
    aksi: p.laporanTerbitId ? "UNDUH_TERBIT" : "UNDUH_DRAF",
    kodeLaporan: p.kodeLaporan,
    format: p.format,
    pekerjaanId: p.id,
    laporanTerbitId: p.laporanTerbitId ?? undefined,
    pengguna,
    ip,
  });

  const nama = encodeURIComponent(p.namaBerkas ?? `${p.kodeLaporan}.${p.format.toLowerCase()}`);
  return new NextResponse(Readable.toWeb(aliran) as ReadableStream, {
    headers: {
      "Content-Type": p.mime ?? (p.format === "PDF" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
      ...(p.ukuranByte ? { "Content-Length": String(p.ukuranByte) } : {}),
      "Content-Disposition": `attachment; filename*=UTF-8''${nama}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
