import { NextResponse } from "next/server";
import type { UkuranKertas } from "@prisma/client";
import { getPengguna } from "@/server/session";
import { deteksiLampiran, simpanFileLaporan } from "@/server/storage";
import { simpanPengaturanDokumen } from "@/modules/laporan/pengaturan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAKS_GAMBAR_BYTE = 3 * 1024 * 1024;

async function prosesGambar(file: FormDataEntryValue | null, label: string): Promise<string | undefined> {
  if (!file || !(file instanceof File) || file.size === 0) return undefined;
  if (file.size > MAKS_GAMBAR_BYTE) throw new Error(`Ukuran ${label} maksimal 3 MB.`);
  const buf = Buffer.from(await file.arrayBuffer());
  const tipe = deteksiLampiran(buf);
  if (!tipe || (tipe.ext !== "png" && tipe.ext !== "jpg")) {
    throw new Error(`${label} harus berupa berkas gambar PNG atau JPG yang valid.`);
  }
  const res = await simpanFileLaporan("laporan-aset", buf, tipe.ext);
  return res.kunci;
}

export async function POST(req: Request) {
  const pengguna = await getPengguna();
  if (!pengguna) return NextResponse.json({ galat: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (!pengguna.peran.includes("WAKA_KURIKULUM")) {
    return NextResponse.json({ galat: "Hanya Waka Kurikulum yang dapat mengubah pengaturan dokumen." }, { status: 403 });
  }

  try {
    const fd = await req.formData();
    const tahunAjaranId = Number(fd.get("tahunAjaranId"));
    if (!Number.isInteger(tahunAjaranId) || tahunAjaranId <= 0) {
      return NextResponse.json({ galat: "Tahun ajaran tidak valid." }, { status: 400 });
    }

    const namaSekolah = String(fd.get("namaSekolah") ?? "").trim();
    if (!namaSekolah) return NextResponse.json({ galat: "Nama sekolah wajib diisi." }, { status: 400 });

    const hapusLogo = fd.get("hapusLogo") === "1";
    const hapusKop = fd.get("hapusKop") === "1";
    const logoKunci = hapusLogo ? null : await prosesGambar(fd.get("logo"), "Logo sekolah");
    const kopGambarKunci = hapusKop ? null : await prosesGambar(fd.get("kopGambar"), "Gambar kop surat");

    const ukuranKertas: UkuranKertas = fd.get("ukuranKertas") === "F4" ? "F4" : "A4";
    const resetNomor = fd.get("resetNomor") === "BULAN" ? "BULAN" : "TAHUN";
    const fontResmi = fd.get("fontResmi") === "Liberation Sans" ? "Liberation Sans" : "Liberation Serif";
    const angka = (k: string, def: number) => Math.max(8, Math.min(40, Number(fd.get(k)) || def));

    const ttdKajurRaw = String(fd.get("ttdKajurJson") ?? "[]");
    let ttdKajur: { jurusanId: number; nama: string; nip: string }[] = [];
    try {
      const parsed = JSON.parse(ttdKajurRaw);
      if (Array.isArray(parsed)) {
        ttdKajur = parsed
          .filter((x) => Number.isInteger(Number(x.jurusanId)))
          .map((x) => ({ jurusanId: Number(x.jurusanId), nama: String(x.nama ?? ""), nip: String(x.nip ?? "-") }));
      }
    } catch {
      return NextResponse.json({ galat: "Format data penandatangan Kajur tidak valid." }, { status: 400 });
    }

    await simpanPengaturanDokumen(pengguna.id, {
      tahunAjaranId,
      namaSekolah,
      kodeSekolah: String(fd.get("kodeSekolah") ?? "SMK"),
      alamat: String(fd.get("alamat") ?? ""),
      kontak: String(fd.get("kontak") ?? ""),
      kotaTempat: String(fd.get("kotaTempat") ?? "Banjarmasin"),
      logoKunci,
      kopGambarKunci,
      namaKepsek: String(fd.get("namaKepsek") ?? ""),
      nipKepsek: String(fd.get("nipKepsek") ?? "-"),
      namaWaka: String(fd.get("namaWaka") ?? ""),
      nipWaka: String(fd.get("nipWaka") ?? "-"),
      polaNomor: String(fd.get("polaNomor") ?? "{urut:3}/{kode}/{bulan_romawi}/{tahun}"),
      resetNomor,
      ukuranKertas,
      marginMm: {
        atas: angka("marginAtas", 18),
        bawah: angka("marginBawah", 18),
        kiri: angka("marginKiri", 20),
        kanan: angka("marginKanan", 15),
      },
      fontResmi,
      ttdKajur,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const pesan = err instanceof Error ? err.message : "Gagal menyimpan pengaturan dokumen.";
    return NextResponse.json({ galat: pesan }, { status: 400 });
  }
}
