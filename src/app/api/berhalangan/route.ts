import { NextResponse } from "next/server";
import type { KategoriBerhalangan } from "@prisma/client";
import { getPengguna } from "@/server/session";
import { deteksiLampiran, hapusBerkas, MAKS_LAMPIRAN_BYTE, simpanLampiran } from "@/server/storage";
import { laporBerhalangan } from "@/modules/jurnal/berhalangan";

export const runtime = "nodejs";
const KATEGORI = ["SAKIT", "IZIN", "DINAS", "LAINNYA"] as const;

export async function POST(req: Request) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ galat: "Permintaan tidak valid." }, { status: 400 });
  }

  const kategoriRaw = String(form.get("kategori") ?? "");
  if (!(KATEGORI as readonly string[]).includes(kategoriRaw)) {
    return NextResponse.json({ galat: "Pilih kategori ketidakhadiran yang valid." }, { status: 400 });
  }

  let lampiran: { kunci: string; nama: string; mime: string; ukuran: number } | null = null;
  const berkas = form.get("lampiran");
  if (berkas instanceof File && berkas.size > 0) {
    if (berkas.size > MAKS_LAMPIRAN_BYTE) {
      return NextResponse.json({ galat: "Ukuran lampiran maksimum 5 MB." }, { status: 413 });
    }
    const buf = Buffer.from(await berkas.arrayBuffer());
    const tipe = deteksiLampiran(buf);
    if (!tipe) return NextResponse.json({ galat: "Lampiran harus berupa berkas PDF, JPG, atau PNG yang valid." }, { status: 415 });
    const { kunci } = await simpanLampiran(buf, tipe);
    lampiran = { kunci, nama: berkas.name.slice(0, 200), mime: tipe.mime, ukuran: buf.length };
  }

  const guruIdRaw = String(form.get("guruId") ?? "").trim();
  const r = await laporBerhalangan(pengguna, {
    guruId: guruIdRaw || undefined,
    tanggalMulai: String(form.get("tanggalMulai") ?? ""),
    tanggalSelesai: String(form.get("tanggalSelesai") ?? ""),
    kategori: kategoriRaw as KategoriBerhalangan,
    uraian: String(form.get("uraian") ?? ""),
    tugasSiswa: String(form.get("tugasSiswa") ?? ""),
    lampiran,
  });

  if (!r.ok) {
    if (lampiran) await hapusBerkas(lampiran.kunci);
    return NextResponse.json({ galat: r.galat }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: r.id, jumlahJam: r.jumlahJam });
}
