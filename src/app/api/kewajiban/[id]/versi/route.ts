import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getPengguna } from "@/server/session";
import { deteksiTipe, hapusBerkas, MAKS_BYTE, simpanBerkas } from "@/server/storage";
import { muatKewajibanBerhak } from "@/modules/perangkat-ajar/akses";
import { STATUS_DI_GURU } from "@/modules/perangkat-ajar/status";

export const runtime = "nodejs";

const galat = (pesan: string, status: number) => NextResponse.json({ galat: pesan }, { status });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const pengguna = await getPengguna();
  if (!pengguna) return galat("Sesi berakhir. Silakan masuk kembali.", 401);

  const id = Number((await params).id);
  if (!Number.isInteger(id)) return galat("Dokumen tidak ditemukan.", 404);

  const k = await muatKewajibanBerhak(db, pengguna, id);
  if (!k) return galat("Dokumen tidak ditemukan.", 404);
  // Hanya guru pemilik yang boleh mengunggah.
  if (k.pengampu.guruId !== pengguna.id) return galat("Hanya guru pemilik yang dapat mengunggah berkas ini.", 403);
  if (!STATUS_DI_GURU.includes(k.status)) return galat("Dokumen sedang diproses dan tidak dapat diubah. Tunggu hingga dikembalikan untuk revisi.", 409);

  const panjang = Number(req.headers.get("content-length") ?? "0");
  if (panjang > MAKS_BYTE + 64 * 1024) return galat(`Ukuran berkas melebihi batas ${MAKS_BYTE / 1024 / 1024} MB.`, 413);

  let berkas: FormDataEntryValue | null;
  try {
    berkas = (await req.formData()).get("berkas");
  } catch {
    return galat("Permintaan unggah tidak valid.", 400);
  }
  if (!(berkas instanceof File) || berkas.size === 0) return galat("Pilih berkas PDF atau DOCX.", 400);
  if (berkas.size > MAKS_BYTE) return galat(`Ukuran berkas melebihi batas ${MAKS_BYTE / 1024 / 1024} MB.`, 413);

  const buf = Buffer.from(await berkas.arrayBuffer());
  const tipe = deteksiTipe(buf);
  if (!tipe) return galat("Isi berkas bukan PDF atau DOCX yang valid. Hanya PDF dan DOCX yang diterima.", 415);

  const nomor = ((await db.versiDokumen.aggregate({ where: { kewajibanId: id }, _max: { nomorVersi: true } }))._max.nomorVersi ?? 0) + 1;
  const { kunci, sha256 } = await simpanBerkas(
    buf,
    { tahun: k.pengampu.semester.tahunAjaran.nama, semester: k.pengampu.semester.jenis, kewajibanId: id, versi: nomor },
    tipe,
  );

  try {
    const versi = await db.$transaction(async (tx) => {
      const v = await tx.versiDokumen.create({
        data: {
          kewajibanId: id, nomorVersi: nomor, namaAsli: berkas.name.slice(0, 200), kunciPenyimpanan: kunci,
          mime: tipe.mime, ukuranByte: buf.length, sha256, diunggahOleh: pengguna.id,
        },
      });
      // Pastikan status belum berubah selama proses unggah.
      const n = await tx.kewajiban.updateMany({ where: { id, status: { in: STATUS_DI_GURU } }, data: { versiTerkiniId: v.id } });
      if (n.count !== 1) throw new Error("STATUS_BERUBAH");
      return v;
    });
    return NextResponse.json({ ok: true, versi: versi.nomorVersi });
  } catch (e) {
    await hapusBerkas(kunci);
    if (e instanceof Error && e.message === "STATUS_BERUBAH") return galat("Status dokumen berubah saat mengunggah. Muat ulang halaman.", 409);
    console.error("Unggah gagal", e);
    return galat("Gagal menyimpan berkas. Coba lagi.", 500);
  }
}
