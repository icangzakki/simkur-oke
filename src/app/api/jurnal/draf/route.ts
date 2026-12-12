import { NextResponse } from "next/server";
import { z } from "zod";
import type { KategoriKendalaKbm } from "@prisma/client";
import { getPengguna } from "@/server/session";
import { simpanAtauKirimJurnal } from "@/modules/jurnal/jurnal";

export const runtime = "nodejs";

const skema = z.object({
  tanggal: z.string(),
  jadwalSlotId: z.number().int(),
  terlaksana: z.boolean(),
  kategoriTidakTerlaksana: z.enum(["KEGIATAN_SEKOLAH", "KENDALA_SARPRAS", "GURU_BERHALANGAN", "CUACA_DARURAT", "LAINNYA"]).nullable().optional(),
  alasanTidakTerlaksana: z.string().max(1500).nullable().optional(),
  materi: z.string().max(500).nullable().optional(),
  ringkasan: z.string().max(2000).nullable().optional(),
  hadir: z.number().int().min(0).max(200).optional(),
  sakit: z.number().int().min(0).max(200).optional(),
  izin: z.number().int().min(0).max(200).optional(),
  alfa: z.number().int().min(0).max(200).optional(),
  namaTidakHadir: z.string().max(1000).nullable().optional(),
  kendala: z.string().max(1000).nullable().optional(),
  kewajibanId: z.number().int().nullable().optional(),
});

export async function PATCH(req: Request) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ galat: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = skema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ galat: "Data draf jurnal tidak valid." }, { status: 400 });

  const r = await simpanAtauKirimJurnal(
    pengguna,
    { ...parsed.data, kategoriTidakTerlaksana: parsed.data.kategoriTidakTerlaksana as KategoriKendalaKbm | null | undefined },
    false,
  );
  if (!r.ok) return NextResponse.json({ galat: r.galat }, { status: 403 });
  return NextResponse.json({ ok: true, id: r.id });
}
