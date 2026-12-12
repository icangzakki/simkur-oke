import { PrismaClient, type KodePeran } from "@prisma/client";
import { hashPassword } from "../src/server/password";
import { seedJenisSupervisi } from "../prisma/seed-supervisi";

/**
 * Inisialisasi produksi (aman dijalankan ulang / idempotent):
 * 1. Mengisi tabel referensi tetap (`peran`, `jenis_dokumen`).
 * 2. Membuat akun Admin pertama jika belum ada (dari env ADMIN_EMAIL & ADMIN_PASSWORD).
 */
const db = new PrismaClient();

async function main() {
  const namaPeran: Record<KodePeran, string> = {
    KEPSEK: "Kepala Sekolah",
    WAKA_KURIKULUM: "Waka Kurikulum",
    KAJUR: "Kajur",
    GURU: "Guru",
    ADMIN: "Admin",
  };
  let adminPeranId = 0;
  for (const kode of Object.keys(namaPeran) as KodePeran[]) {
    const p = await db.peran.upsert({
      where: { kode },
      update: { nama: namaPeran[kode] },
      create: { kode, nama: namaPeran[kode] },
    });
    if (kode === "ADMIN") adminPeranId = p.id;
  }

  for (const [kode, nama] of [
    ["ATP", "Alur Tujuan Pembelajaran (ATP)"],
    ["KKTP", "Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)"],
    ["MODUL_AJAR", "Modul Ajar"],
    ["PROTA", "Program Tahunan (Prota)"],
    ["PROMES", "Program Semester (Promes)"],
  ]) {
    await db.jenisDokumen.upsert({ where: { kode }, update: { nama }, create: { kode, nama } });
  }
  await seedJenisSupervisi(db);

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const nama = process.env.ADMIN_NAMA?.trim() || "Admin Sekolah";

  if (!email || !password || password.length < 10) {
    console.log("Referensi peran & jenis dokumen selesai. Untuk membuat akun Admin, set ADMIN_EMAIL dan ADMIN_PASSWORD (min. 10 karakter).");
    return;
  }

  const pengguna = await db.pengguna.upsert({
    where: { email },
    update: {},
    create: { nama, email, passwordHash: await hashPassword(password), wajibGantiPassword: true },
  });
  const sudah = await db.peranPengguna.findFirst({ where: { penggunaId: pengguna.id, peranId: adminPeranId } });
  if (!sudah) await db.peranPengguna.create({ data: { penggunaId: pengguna.id, peranId: adminPeranId } });

  console.log(`Akun Admin siap: ${email} (wajib ganti password saat login pertama).`);
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
