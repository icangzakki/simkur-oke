import { NextResponse } from "next/server";
import { z } from "zod";
import { getPengguna } from "@/server/session";
import { simpanDrafPenilaian } from "@/modules/supervisi/penilaian";

export const runtime = "nodejs";

const skema = z.object({
  skor: z
    .array(z.object({ indikatorId: z.number().int(), skor: z.number().int(), catatan: z.string().max(1000).optional() }))
    .max(200)
    .optional(),
  kesimpulan: z.string().max(3000).optional(),
  kekuatan: z.string().max(3000).optional(),
  areaPerbaikan: z.string().max(3000).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });

  const id = Number((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ galat: "Supervisi tidak ditemukan." }, { status: 404 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ galat: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = skema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ galat: "Data penilaian tidak valid." }, { status: 400 });

  const r = await simpanDrafPenilaian(pengguna, id, parsed.data);
  if (!r.ok) return NextResponse.json({ galat: r.galat }, { status: 403 });
  return NextResponse.json({ ok: true, waktu: new Date().toISOString() });
}
