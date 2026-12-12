import { PrismaClient, type KodePeran } from "@prisma/client";
import { hashPassword } from "../src/server/password";
import { seedInstrumenContoh } from "./seed-supervisi";
import { seedJurnalContoh } from "./seed-jurnal";

const db = new PrismaClient();

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 8) throw new Error("Isi SEED_PASSWORD (min. 8 karakter) di .env.");
  if (process.env.NODE_ENV === "production") throw new Error("Seed data contoh tidak boleh dijalankan di produksi.");
  const passwordHash = await hashPassword(password);

  // Referensi tetap
  const namaPeran: Record<KodePeran, string> = {
    KEPSEK: "Kepala Sekolah", WAKA_KURIKULUM: "Waka Kurikulum", KAJUR: "Kajur", GURU: "Guru", ADMIN: "Admin",
  };
  const peran = {} as Record<KodePeran, number>;
  for (const kode of Object.keys(namaPeran) as KodePeran[]) {
    peran[kode] = (await db.peran.upsert({ where: { kode }, update: { nama: namaPeran[kode] }, create: { kode, nama: namaPeran[kode] } })).id;
  }
  for (const [kode, nama] of [["ATP", "Alur Tujuan Pembelajaran (ATP)"], ["KKTP", "Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)"], ["MODUL_AJAR", "Modul Ajar"], ["PROTA", "Program Tahunan (Prota)"], ["PROMES", "Program Semester (Promes)"]]) {
    await db.jenisDokumen.upsert({ where: { kode }, update: { nama }, create: { kode, nama } });
  }

  // Data master contoh
  const tkj = await db.jurusan.upsert({ where: { kode: "TKJ" }, update: {}, create: { kode: "TKJ", nama: "Teknik Komputer dan Jaringan" } });
  const tbsm = await db.jurusan.upsert({ where: { kode: "TBSM" }, update: {}, create: { kode: "TBSM", nama: "Teknik dan Bisnis Sepeda Motor" } });
  const ta = await db.tahunAjaran.upsert({ where: { nama: "2025/2026" }, update: {}, create: { nama: "2025/2026", aktif: true } });
  const ganjil = await db.semester.upsert({
    where: { tahunAjaranId_jenis: { tahunAjaranId: ta.id, jenis: "GANJIL" } },
    update: {}, create: { tahunAjaranId: ta.id, jenis: "GANJIL", mulai: new Date("2025-07-14"), selesai: new Date("2025-12-20"), aktif: true },
  });
  await db.semester.upsert({
    where: { tahunAjaranId_jenis: { tahunAjaranId: ta.id, jenis: "GENAP" } },
    update: {}, create: { tahunAjaranId: ta.id, jenis: "GENAP", mulai: new Date("2026-01-05"), selesai: new Date("2026-06-20") },
  });

  const mapelData = [
    { kode: "MTK", nama: "Matematika", kelompok: "Umum", jurusanId: null },
    { kode: "BIN", nama: "Bahasa Indonesia", kelompok: "Umum", jurusanId: null },
    { kode: "ASJ", nama: "Administrasi Sistem Jaringan", kelompok: "Kejuruan", jurusanId: tkj.id },
    { kode: "TLJ", nama: "Teknologi Layanan Jaringan", kelompok: "Kejuruan", jurusanId: tkj.id },
    { kode: "PSM", nama: "Perawatan Sepeda Motor", kelompok: "Kejuruan", jurusanId: tbsm.id },
    { kode: "EFI", nama: "Sistem Injeksi (EFI)", kelompok: "Kejuruan", jurusanId: tbsm.id },
  ];
  const mapel: Record<string, number> = {};
  for (const m of mapelData) mapel[m.kode] = (await db.mapel.upsert({ where: { kode: m.kode }, update: {}, create: m })).id;

  const rombelData = [
    { nama: "X TKJ 1", tingkat: 10, jurusanId: tkj.id }, { nama: "XI TKJ 1", tingkat: 11, jurusanId: tkj.id },
    { nama: "X TBSM 1", tingkat: 10, jurusanId: tbsm.id }, { nama: "XI TBSM 1", tingkat: 11, jurusanId: tbsm.id },
  ];
  const rombel: Record<string, number> = {};
  for (const r of rombelData) {
    rombel[r.nama] = (await db.rombel.upsert({ where: { tahunAjaranId_nama: { tahunAjaranId: ta.id, nama: r.nama } }, update: {}, create: { ...r, tahunAjaranId: ta.id } })).id;
  }

  // Akun contoh: [nama, email, peran tambahan, jurusan induk, kajur di jurusan]
  type Akun = { nama: string; email: string; peran: KodePeran[]; guru?: number; kajur?: number };
  const akun: Akun[] = [
    { nama: "Admin Sistem", email: "admin@contoh.sch.id", peran: ["ADMIN"] },
    { nama: "Drs. Hadi Kepala Sekolah", email: "kepsek@contoh.sch.id", peran: ["KEPSEK"] },
    { nama: "Rina Waka Kurikulum, S.Pd.", email: "waka@contoh.sch.id", peran: ["WAKA_KURIKULUM"] },
    { nama: "Budi Kajur TKJ, S.Kom.", email: "kajur.tkj@contoh.sch.id", peran: ["KAJUR", "GURU"], guru: tkj.id, kajur: tkj.id },
    { nama: "Agus Kajur TBSM, S.Pd.T.", email: "kajur.tbsm@contoh.sch.id", peran: ["KAJUR", "GURU"], guru: tbsm.id, kajur: tbsm.id },
    { nama: "Siti Guru Matematika, S.Pd.", email: "siti@contoh.sch.id", peran: ["GURU"], guru: tkj.id },
    { nama: "Dewi Guru Bahasa, S.Pd.", email: "dewi@contoh.sch.id", peran: ["GURU"], guru: tbsm.id },
    { nama: "Eko Guru TKJ, S.Kom.", email: "eko@contoh.sch.id", peran: ["GURU"], guru: tkj.id },
    { nama: "Joko Guru TBSM, S.Pd.T.", email: "joko@contoh.sch.id", peran: ["GURU"], guru: tbsm.id },
  ];
  const id: Record<string, string> = {};
  for (const a of akun) {
    const p = await db.pengguna.upsert({ where: { email: a.email }, update: {}, create: { nama: a.nama, email: a.email, passwordHash } });
    id[a.email] = p.id;
    for (const kode of a.peran) {
      const jurusanId = kode === "KAJUR" ? a.kajur ?? null : null;
      const ada = await db.peranPengguna.findFirst({ where: { penggunaId: p.id, peranId: peran[kode], jurusanId } });
      if (!ada) await db.peranPengguna.create({ data: { penggunaId: p.id, peranId: peran[kode], jurusanId } });
    }
    if (a.guru) await db.guru.upsert({ where: { penggunaId: p.id }, update: {}, create: { penggunaId: p.id, jurusanIndukId: a.guru } });
  }

  // Pengampu: [email guru, kode mapel, rombel]
  const pengampu: [string, string, string][] = [
    ["siti@contoh.sch.id", "MTK", "X TKJ 1"], ["siti@contoh.sch.id", "MTK", "X TBSM 1"],
    ["dewi@contoh.sch.id", "BIN", "XI TKJ 1"], ["dewi@contoh.sch.id", "BIN", "XI TBSM 1"],
    ["kajur.tkj@contoh.sch.id", "ASJ", "XI TKJ 1"], ["eko@contoh.sch.id", "TLJ", "XI TKJ 1"],
    ["kajur.tbsm@contoh.sch.id", "PSM", "X TBSM 1"], ["joko@contoh.sch.id", "EFI", "XI TBSM 1"],
  ];
  for (const [email, kode, nama] of pengampu) {
    await db.pengampu.upsert({
      where: { semesterId_mapelId_rombelId: { semesterId: ganjil.id, mapelId: mapel[kode], rombelId: rombel[nama] } },
      update: {}, create: { semesterId: ganjil.id, guruId: id[email], mapelId: mapel[kode], rombelId: rombel[nama] },
    });
  }

  // Dokumen wajib semester aktif + kewajiban tiap guru
  const jenisDok = await db.jenisDokumen.findMany();
  const tenggat = [30, 30, 45, 45, 45];
  for (const [i, j] of jenisDok.entries()) {
    await db.dokumenWajib.upsert({
      where: { semesterId_jenisDokumenId: { semesterId: ganjil.id, jenisDokumenId: j.id } },
      update: {}, create: { semesterId: ganjil.id, jenisDokumenId: j.id, tenggat: new Date(Date.now() + (tenggat[i] ?? 30) * 86400_000), ditetapkanOleh: id["waka@contoh.sch.id"] },
    });
  }
  const pengampuSemua = await db.pengampu.findMany({ where: { semesterId: ganjil.id }, select: { id: true } });
  const wajibSemua = await db.dokumenWajib.findMany({ where: { semesterId: ganjil.id }, select: { id: true } });
  await db.kewajiban.createMany({ data: pengampuSemua.flatMap((p) => wajibSemua.map((w) => ({ pengampuId: p.id, dokumenWajibId: w.id }))), skipDuplicates: true });

  // Jenis & instrumen contoh Supervisi (Tahap 2)
  await seedInstrumenContoh(db, ta.id, id["waka@contoh.sch.id"]);
  // Jadwal pelajaran contoh, kalender, dan piket (Tahap 3)
  await seedJurnalContoh(db, ganjil.id, id["waka@contoh.sch.id"], id, mapel, rombel);

  console.log(`Seed selesai. ${akun.length} akun contoh dibuat (password: nilai SEED_PASSWORD).`);
  console.log("Akun: " + akun.map((a) => a.email).join(", "));
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
