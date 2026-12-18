import { NextResponse } from "next/server";
import { getPengguna } from "@/server/session";
import { ambilIpKlien } from "@/server/ip";
import { pratinjauHtmlLaporan } from "@/modules/laporan/mesin";
import type { FilterUmum } from "@/modules/laporan/tipe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (pengguna.peran.every((r) => r === "ADMIN")) {
    return NextResponse.json({ galat: "Admin tidak memiliki akses ke Pusat Laporan." }, { status: 403 });
  }

  let body: { kodeLaporan?: string; parameter?: FilterUmum };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ galat: "Format permintaan tidak valid." }, { status: 400 });
  }

  if (!body.kodeLaporan || typeof body.kodeLaporan !== "string") {
    return NextResponse.json({ galat: "Kode laporan wajib diisi." }, { status: 400 });
  }

  try {
    const ip = ambilIpKlien(req.headers);
    const hasil = await pratinjauHtmlLaporan(pengguna, body.kodeLaporan, body.parameter ?? {}, ip);
    return NextResponse.json({ ok: true, ...hasil });
  } catch (err) {
    const pesan = err instanceof Error ? err.message : "Gagal memuat pratinjau laporan.";
    const status = /tidak memiliki akses|tidak diizinkan|hanya dapat|tidak berada/i.test(pesan) ? 403 : 400;
    return NextResponse.json({ galat: pesan }, { status });
  }
}
