import { randomUUID, createHash } from "node:crypto";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";

export const MAKS_BYTE = Number(process.env.MAX_UPLOAD_MB ?? "10") * 1024 * 1024;

const akar = () => path.resolve(process.env.UPLOAD_DIR ?? "./data/uploads");

export type JenisBerkas = { ext: "pdf" | "docx"; mime: string };
export type JenisLampiran = { ext: "pdf" | "jpg" | "png"; mime: string };
export const MAKS_LAMPIRAN_BYTE = 5 * 1024 * 1024;

/** Deteksi isi berkas lampiran ketidakhadiran (PDF, JPEG, PNG) berdasarkan magic bytes. */
export function deteksiLampiran(buf: Buffer): JenisLampiran | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: "png", mime: "image/png" };
  return null;
}

export async function simpanLampiran(buf: Buffer, tipe: JenisLampiran) {
  const kunci = path.join("berhalangan", `${randomUUID()}.${tipe.ext}`);
  const tujuan = path.join(akar(), kunci);
  const sementara = path.join(akar(), "_tmp", randomUUID());
  await mkdir(path.dirname(tujuan), { recursive: true });
  await mkdir(path.dirname(sementara), { recursive: true });
  await writeFile(sementara, buf, { mode: 0o640 });
  await rename(sementara, tujuan);
  return { kunci };
}

/** Menentukan tipe dari ISI berkas (bukan ekstensi/MIME kiriman klien). null = tidak didukung. */
export function deteksiTipe(buf: Buffer): JenisBerkas | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  const zip = buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  if (zip && buf.includes(Buffer.from("word/document.xml")) && buf.includes(Buffer.from("[Content_Types].xml"))) {
    return { ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  }
  return null;
}

/** Menyimpan berkas ke volume lokal. Mengembalikan kunci relatif (disimpan di DB). */
export async function simpanBerkas(buf: Buffer, bagian: { tahun: string; semester: string; kewajibanId: number; versi: number }, tipe: JenisBerkas) {
  const aman = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "-");
  const kunci = path.join(aman(bagian.tahun), aman(bagian.semester), String(bagian.kewajibanId), `v${bagian.versi}-${randomUUID()}.${tipe.ext}`);
  const tujuan = path.join(akar(), kunci);
  const sementara = path.join(akar(), "_tmp", randomUUID());
  await mkdir(path.dirname(tujuan), { recursive: true });
  await mkdir(path.dirname(sementara), { recursive: true });
  await writeFile(sementara, buf, { mode: 0o640 });
  await rename(sementara, tujuan);
  return { kunci, sha256: createHash("sha256").update(buf).digest("hex") };
}

export async function hapusBerkas(kunci: string) {
  await rm(pathDariKunci(kunci), { force: true });
}

/** Path absolut dari kunci di DB. Menolak apa pun yang keluar dari folder unggahan. */
export function pathDariKunci(kunci: string) {
  const p = path.resolve(akar(), kunci);
  if (!p.startsWith(akar() + path.sep)) throw new Error("Kunci berkas tidak valid.");
  return p;
}

export async function berkasAda(kunci: string): Promise<boolean> {
  try {
    await access(pathDariKunci(kunci));
    return true;
  } catch {
    return false;
  }
}

export const bacaBerkas = (kunci: string) => createReadStream(pathDariKunci(kunci));

export async function simpanFileLaporan(
  folder: "laporan-aset" | "laporan-tmp" | "laporan-terbit",
  buf: Buffer,
  ext: string,
) {
  const bersih = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const kunci = path.join(folder, `${randomUUID()}.${bersih}`);
  const tujuan = path.join(akar(), kunci);
  const sementara = path.join(akar(), "_tmp", randomUUID());
  await mkdir(path.dirname(tujuan), { recursive: true });
  await mkdir(path.dirname(sementara), { recursive: true });
  await writeFile(sementara, buf, { mode: 0o640 });
  await rename(sementara, tujuan);
  return {
    kunci,
    ukuranByte: buf.length,
    sha256: createHash("sha256").update(buf).digest("hex"),
  };
}

/** Membaca gambar logo/kop lokal sebagai data URI agar rendering PDF 100% offline. */
export async function bacaDataUriGambar(kunci: string | null | undefined): Promise<string | null> {
  if (!kunci) return null;
  try {
    const p = pathDariKunci(kunci);
    const buf = await readFile(p);
    const mime = kunci.endsWith(".png") ? "image/png" : "image/jpeg";
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}
