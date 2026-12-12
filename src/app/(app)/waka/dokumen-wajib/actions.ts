"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { buatKewajibanSemester } from "@/modules/perangkat-ajar/kewajiban";

export type StatusWajib = { galat?: string; sukses?: string };

const RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export async function simpanDokumenWajib(semesterId: number, _: StatusWajib, form: FormData): Promise<StatusWajib> {
  const waka = await wajibPeran("WAKA_KURIKULUM");
  const semester = await db.semester.findUnique({ where: { id: semesterId } });
  if (!semester) return { galat: "Semester tidak ditemukan." };

  const jenis = await db.jenisDokumen.findMany();
  const rencana: { jenisId: number; tenggat: Date | null; nama: string }[] = [];
  for (const j of jenis) {
    const v = String(form.get(`tenggat_${j.id}`) ?? "").trim();
    if (!v) { rencana.push({ jenisId: j.id, tenggat: null, nama: j.nama }); continue; }
    // Input waktu setempat (WITA) → disimpan sebagai waktu absolut.
    const d = RE.test(v) ? new Date(`${v}:00+08:00`) : null;
    if (!d || Number.isNaN(d.getTime())) return { galat: `Tenggat ${j.nama} tidak valid.` };
    rencana.push({ jenisId: j.id, tenggat: d, nama: j.nama });
  }

  try {
    const dibuat = await db.$transaction(async (tx) => {
      for (const r of rencana) {
        const ada = await tx.dokumenWajib.findUnique({ where: { semesterId_jenisDokumenId: { semesterId, jenisDokumenId: r.jenisId } } });
        if (r.tenggat) {
          if (ada) await tx.dokumenWajib.update({ where: { id: ada.id }, data: { tenggat: r.tenggat, ditetapkanOleh: waka.id } });
          else await tx.dokumenWajib.create({ data: { semesterId, jenisDokumenId: r.jenisId, tenggat: r.tenggat, ditetapkanOleh: waka.id } });
        } else if (ada) {
          const terpakai = await tx.kewajiban.count({ where: { dokumenWajibId: ada.id, OR: [{ status: { not: "BELUM" } }, { versiTerkiniId: { not: null } }] } });
          if (terpakai > 0) throw new Error(`TERPAKAI:${r.nama}`);
          await tx.kewajiban.deleteMany({ where: { dokumenWajibId: ada.id } });
          await tx.dokumenWajib.delete({ where: { id: ada.id } });
        }
      }
      return buatKewajibanSemester(tx, semesterId);
    });
    revalidatePath("/", "layout");
    return { sukses: `Tersimpan. ${dibuat} kewajiban baru dibuat untuk guru.` };
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("TERPAKAI:")) return { galat: `${e.message.slice(9)} tidak dapat dihapus karena sudah ada guru yang mengunggah atau mengajukan.` };
    console.error(e);
    return { galat: "Gagal menyimpan. Coba lagi." };
  }
}
