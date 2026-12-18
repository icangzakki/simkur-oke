import { NextResponse } from "next/server";
import type { FormatLaporan, ModeLaporan } from "@prisma/client";
import { getPengguna } from "@/server/session";
import { ambilIpKlien } from "@/server/ip";
import { buatPekerjaanLaporan } from "@/modules/laporan/mesin";
import type { FilterUmum } from "@/modules/laporan/tipe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (pengguna.peran.every((r) => r === "ADMIN")) {
    return NextResponse.json({ galat: "Admin tidak memiliki akses untuk membuat laporan." }, { status: 403 });
  }

  let body: { kodeLaporan?: string; format?: string; mode?: string; parameter?: FilterUmum };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ galat: "Format permintaan tidak valid." }, { status: 400 });
  }

  const format = body.format === "XLSX" ? "XLSX" : body.format === "PDF" ? "PDF" : null;
  const mode = body.mode === "TERBIT" ? "TERBIT" : body.mode === "DRAF" ? "DRAF" : null;
  if (!body.kodeLaporan || !format || !mode) {
    return NextResponse.json({ galat: "Parameter kodeLaporan, format (PDF/XLSX), dan mode (DRAF/TERBIT) wajib valid." }, { status: 400 });
  }

  try {
    const ip = ambilIpKlien(req.headers);
    const hasil = await buatPekerjaanLaporan(pengguna, {
      kodeLaporan: body.kodeLaporan,
      format: format as FormatLaporan,
      mode: mode as ModeLaporan,
      parameter: body.parameter ?? {},
      ip,
    });
    return NextResponse.json({ ok: true, ...hasil }, { status: 202 });
  } catch (err) {
    const pesan = err instanceof Error ? err.message : "Gagal membuat dokumen laporan.";
    const status = /tidak memiliki akses|tidak diizinkan|hanya|tidak berada/i.test(pesan) ? 403 : 400;
    return NextResponse.json({ galat: pesan }, { status });
  }
}
