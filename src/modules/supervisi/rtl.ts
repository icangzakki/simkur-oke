import type { StatusRtl } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { peranUtamaUntukLog } from "./akses";

export type HasilRtl = { ok: true; id?: number } | { ok: false; galat: string };
const gagal = (galat: string): HasilRtl => ({ ok: false, galat });

export async function buatRtl(penilai: KonteksPengguna, supervisiId: number, uraianMentah: string, tenggatStr: string): Promise<HasilRtl> {
  const uraian = uraianMentah.trim();
  if (!uraian) return gagal("Uraian rencana tindak lanjut wajib diisi.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tenggatStr)) return gagal("Tenggat RTL tidak valid.");
  const tenggat = new Date(`${tenggatStr}T00:00:00Z`);

  const s = await db.supervisi.findUnique({ where: { id: supervisiId } });
  if (!s || s.penilaiId !== penilai.id) return gagal("Hanya penilai supervisi ini yang dapat membuat rencana tindak lanjut.");
  if (s.status !== "TERKUNCI") return gagal("Rencana tindak lanjut hanya dapat dibuat setelah penilaian dikunci.");

  const rtl = await db.$transaction(async (tx) => {
    const r = await tx.supervisiRtl.create({
      data: { supervisiId, uraian, tenggat, status: "DIRENCANAKAN", dibuatOleh: penilai.id },
    });
    await tx.supervisiLog.create({
      data: {
        supervisiId,
        rtlId: r.id,
        aksi: "RTL_DIBUAT",
        aktorId: penilai.id,
        peranAktor: peranUtamaUntukLog(penilai),
        sesudah: { rtlId: r.id, uraian, tenggat: tenggatStr },
      },
    });
    return r;
  });
  return { ok: true, id: rtl.id };
}

export async function ubahProgresRtl(subjek: KonteksPengguna, rtlId: number, statusBaru: StatusRtl, tanggapanMentah?: string): Promise<HasilRtl> {
  const rtl = await db.supervisiRtl.findUnique({ where: { id: rtlId }, include: { supervisi: true } });
  if (!rtl || rtl.supervisi.subjekId !== subjek.id) return gagal("Tindak lanjut tidak ditemukan.");
  if (rtl.status === "TERVERIFIKASI") return gagal("Tindak lanjut ini sudah diverifikasi selesai.");
  if (statusBaru !== "BERJALAN" && statusBaru !== "SELESAI") return gagal("Status tujuan tidak valid untuk guru.");

  const tanggapan = (tanggapanMentah ?? "").trim();
  await db.$transaction(async (tx) => {
    await tx.supervisiRtl.update({ where: { id: rtlId }, data: { status: statusBaru } });
    if (tanggapan) {
      await tx.supervisiRtlTanggapan.create({ data: { rtlId, penulisId: subjek.id, isi: tanggapan } });
    }
    await tx.supervisiLog.create({
      data: {
        supervisiId: rtl.supervisiId,
        rtlId,
        aksi: "RTL_STATUS",
        aktorId: subjek.id,
        peranAktor: peranUtamaUntukLog(subjek, rtl.supervisi.peranSubjek),
        sebelum: { status: rtl.status },
        sesudah: { status: statusBaru },
        alasan: tanggapan || null,
      },
    });
  });
  return { ok: true, id: rtlId };
}

export async function tambahTanggapanRtl(aktor: KonteksPengguna, rtlId: number, isiMentah: string): Promise<HasilRtl> {
  const isi = isiMentah.trim();
  if (!isi) return gagal("Tanggapan atau refleksi tidak boleh kosong.");
  const rtl = await db.supervisiRtl.findUnique({ where: { id: rtlId }, include: { supervisi: true } });
  if (!rtl) return gagal("Tindak lanjut tidak ditemukan.");
  if (aktor.id !== rtl.supervisi.subjekId && aktor.id !== rtl.supervisi.penilaiId) {
    return gagal("Anda tidak berwenang menambah tanggapan pada tindak lanjut ini.");
  }

  await db.supervisiRtlTanggapan.create({ data: { rtlId, penulisId: aktor.id, isi } });
  return { ok: true, id: rtlId };
}

export async function verifikasiRtl(penilai: KonteksPengguna, rtlId: number, terima: boolean, catatanMentah?: string): Promise<HasilRtl> {
  const rtl = await db.supervisiRtl.findUnique({ where: { id: rtlId }, include: { supervisi: true } });
  if (!rtl || rtl.supervisi.penilaiId !== penilai.id) return gagal("Hanya penilai supervisi ini yang dapat memverifikasi tindak lanjut.");
  if (rtl.status !== "SELESAI") return gagal("Tindak lanjut harus dilaporkan selesai oleh guru sebelum diverifikasi.");

  const catatan = (catatanMentah ?? "").trim();
  if (!terima && !catatan) return gagal("Catatan wajib diisi saat mengembalikan tindak lanjut ke status Berjalan.");

  const statusBaru: StatusRtl = terima ? "TERVERIFIKASI" : "BERJALAN";
  await db.$transaction(async (tx) => {
    await tx.supervisiRtl.update({
      where: { id: rtlId },
      data: { status: statusBaru, ...(terima ? { diverifikasiOleh: penilai.id, diverifikasiAt: new Date() } : {}) },
    });
    if (catatan) {
      await tx.supervisiRtlTanggapan.create({ data: { rtlId, penulisId: penilai.id, isi: catatan } });
    }
    await tx.supervisiLog.create({
      data: {
        supervisiId: rtl.supervisiId,
        rtlId,
        aksi: terima ? "RTL_DIVERIFIKASI" : "RTL_STATUS",
        aktorId: penilai.id,
        peranAktor: peranUtamaUntukLog(penilai),
        sebelum: { status: rtl.status },
        sesudah: { status: statusBaru },
        alasan: catatan || null,
      },
    });
  });
  return { ok: true, id: rtlId };
}
