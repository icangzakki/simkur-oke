import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { hapusCache } from "@/server/cache";
import { generatePasswordSementara, hashPassword } from "@/server/password";
import { buatCsv, parseCsv, type GalatBaris } from "./csv";
import { buatKewajibanSemester } from "@/modules/perangkat-ajar/kewajiban";

export const JENIS_IMPOR = ["jurusan", "tahun-ajaran", "mapel", "rombel", "guru", "pengampu"] as const;
export type JenisImpor = (typeof JENIS_IMPOR)[number];

type Definisi = {
  judul: string;
  urutan: number;
  petunjuk: string;
  kolom: readonly string[];
  contoh: string[][];
};

export const DEFINISI: Record<JenisImpor, Definisi> = {
  jurusan: {
    judul: "Jurusan",
    urutan: 1,
    petunjuk: "Kode jurusan harus unik, mis. TKJ.",
    kolom: ["kode", "nama"],
    contoh: [["TKJ", "Teknik Komputer dan Jaringan"], ["TBSM", "Teknik dan Bisnis Sepeda Motor"]],
  },
  "tahun-ajaran": {
    judul: "Tahun Ajaran & Semester",
    urutan: 2,
    petunjuk: "Satu baris per semester. semester: GANJIL atau GENAP. Tanggal format TTTT-BB-HH. aktif: ya/tidak (hanya satu semester aktif).",
    kolom: ["tahun_ajaran", "semester", "mulai", "selesai", "aktif"],
    contoh: [["2025/2026", "GANJIL", "2025-07-14", "2025-12-20", "ya"], ["2025/2026", "GENAP", "2026-01-05", "2026-06-20", "tidak"]],
  },
  mapel: {
    judul: "Mata Pelajaran",
    urutan: 3,
    petunjuk: "kelompok: Umum, Kejuruan, atau Muatan Lokal. kode_jurusan boleh kosong untuk mapel umum.",
    kolom: ["kode", "nama", "kelompok", "kode_jurusan"],
    contoh: [["MTK", "Matematika", "Umum", ""], ["ASJ", "Administrasi Sistem Jaringan", "Kejuruan", "TKJ"]],
  },
  rombel: {
    judul: "Rombel / Kelas",
    urutan: 4,
    petunjuk: "tingkat: 10, 11, atau 12. Tahun ajaran dan kode jurusan harus sudah diimpor.",
    kolom: ["tahun_ajaran", "nama", "tingkat", "kode_jurusan"],
    contoh: [["2025/2026", "X TKJ 1", "10", "TKJ"], ["2025/2026", "XI TKJ 1", "11", "TKJ"]],
  },
  guru: {
    judul: "Guru (membuat akun)",
    urutan: 5,
    petunjuk: "Email dipakai untuk login. Password sementara dibuat otomatis dan ditampilkan SEKALI setelah impor. kajur_jurusan (opsional): kode jurusan jika guru ini juga Kajur.",
    kolom: ["nama", "email", "nip", "nuptk", "kode_jurusan_induk", "kajur_jurusan"],
    contoh: [["Budi Santoso, S.Kom.", "budi@sekolah.sch.id", "198501012010011001", "", "TKJ", "TKJ"], ["Siti Aminah, S.Pd.", "siti@sekolah.sch.id", "", "", "", ""]],
  },
  pengampu: {
    judul: "Pengampu (guru mengampu mapel di rombel)",
    urutan: 6,
    petunjuk: "Menentukan dokumen apa yang wajib diunggah tiap guru. Semua rujukan harus sudah diimpor.",
    kolom: ["tahun_ajaran", "semester", "email_guru", "kode_mapel", "nama_rombel"],
    contoh: [["2025/2026", "GANJIL", "budi@sekolah.sch.id", "ASJ", "XI TKJ 1"]],
  },
};

export function templateCsv(jenis: JenisImpor) {
  const d = DEFINISI[jenis];
  return buatCsv(d.kolom, d.contoh);
}

export type HasilImpor = {
  ok: boolean;
  diterapkan: boolean;
  galat: GalatBaris[];
  jumlahBaris: number;
  dibuat: number;
  diperbarui: number;
  passwordBaru: { nama: string; email: string; password: string }[];
};

type Tx = Prisma.TransactionClient;
type Rencana = { galat: GalatBaris[]; dibuat: number; diperbarui: number; jalankan: (tx: Tx) => Promise<void>; passwordBaru: HasilImpor["passwordBaru"] };
type Baris = { nomor: number; data: Record<string, string> };

const RE_TAHUN = /^(\d{4})\/(\d{4})$/;
const RE_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function tanggal(v: string): Date | null {
  if (!RE_TANGGAL.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : d;
}

function adaTahunValid(v: string) {
  const m = RE_TAHUN.exec(v);
  return !!m && Number(m[2]) === Number(m[1]) + 1;
}

const kosong = (): Rencana => ({ galat: [], dibuat: 0, diperbarui: 0, jalankan: async () => {}, passwordBaru: [] });

// ───────── perencana per jenis ─────────

async function rencanaJurusan(baris: Baris[]): Promise<Rencana> {
  const r = kosong();
  const ada = new Map((await db.jurusan.findMany()).map((j) => [j.kode, j]));
  const dalamBerkas = new Set<string>();
  const data: { kode: string; nama: string }[] = [];
  for (const { nomor, data: b } of baris) {
    const kode = b.kode.toUpperCase();
    if (!kode) { r.galat.push({ baris: nomor, kolom: "kode", pesan: "Kode wajib diisi." }); continue; }
    if (!b.nama) { r.galat.push({ baris: nomor, kolom: "nama", pesan: "Nama wajib diisi." }); continue; }
    if (dalamBerkas.has(kode)) { r.galat.push({ baris: nomor, kolom: "kode", pesan: `Kode '${kode}' muncul lebih dari sekali di berkas.` }); continue; }
    dalamBerkas.add(kode);
    ada.has(kode) ? r.diperbarui++ : r.dibuat++;
    data.push({ kode, nama: b.nama });
  }
  r.jalankan = async (tx) => {
    for (const d of data) await tx.jurusan.upsert({ where: { kode: d.kode }, update: { nama: d.nama }, create: d });
  };
  return r;
}

async function rencanaTahunAjaran(baris: Baris[]): Promise<Rencana> {
  const r = kosong();
  const dalamBerkas = new Set<string>();
  let jumlahAktif = 0;
  const data: { tahun: string; jenis: "GANJIL" | "GENAP"; mulai: Date | null; selesai: Date | null; aktif: boolean }[] = [];
  const ada = new Set((await db.semester.findMany({ include: { tahunAjaran: true } })).map((s) => `${s.tahunAjaran.nama}|${s.jenis}`));

  for (const { nomor, data: b } of baris) {
    const galatAwal = r.galat.length;
    if (!adaTahunValid(b.tahun_ajaran)) r.galat.push({ baris: nomor, kolom: "tahun_ajaran", pesan: `'${b.tahun_ajaran}' tidak valid. Contoh yang benar: 2025/2026.` });
    const jenis = b.semester.toUpperCase();
    if (jenis !== "GANJIL" && jenis !== "GENAP") r.galat.push({ baris: nomor, kolom: "semester", pesan: "Semester harus GANJIL atau GENAP." });
    const mulai = b.mulai ? tanggal(b.mulai) : null;
    const selesai = b.selesai ? tanggal(b.selesai) : null;
    if (b.mulai && !mulai) r.galat.push({ baris: nomor, kolom: "mulai", pesan: "Tanggal tidak valid. Gunakan format TTTT-BB-HH." });
    if (b.selesai && !selesai) r.galat.push({ baris: nomor, kolom: "selesai", pesan: "Tanggal tidak valid. Gunakan format TTTT-BB-HH." });
    if (mulai && selesai && selesai < mulai) r.galat.push({ baris: nomor, kolom: "selesai", pesan: "Tanggal selesai lebih awal dari tanggal mulai." });
    const aktifTeks = b.aktif.toLowerCase();
    if (aktifTeks && !["ya", "tidak"].includes(aktifTeks)) r.galat.push({ baris: nomor, kolom: "aktif", pesan: "Isi dengan 'ya' atau 'tidak'." });
    const kunci = `${b.tahun_ajaran}|${jenis}`;
    if (dalamBerkas.has(kunci)) r.galat.push({ baris: nomor, pesan: `Semester ${jenis} ${b.tahun_ajaran} muncul lebih dari sekali.` });
    if (aktifTeks === "ya" && ++jumlahAktif > 1) r.galat.push({ baris: nomor, kolom: "aktif", pesan: "Hanya satu semester yang boleh aktif." });
    if (r.galat.length > galatAwal) continue;
    dalamBerkas.add(kunci);
    ada.has(kunci) ? r.diperbarui++ : r.dibuat++;
    data.push({ tahun: b.tahun_ajaran, jenis: jenis as "GANJIL" | "GENAP", mulai, selesai, aktif: aktifTeks === "ya" });
  }

  r.jalankan = async (tx) => {
    if (data.some((d) => d.aktif)) {
      await tx.semester.updateMany({ data: { aktif: false } });
      await tx.tahunAjaran.updateMany({ data: { aktif: false } });
    }
    for (const d of data) {
      const ta = await tx.tahunAjaran.upsert({
        where: { nama: d.tahun },
        update: d.aktif ? { aktif: true } : {},
        create: { nama: d.tahun, aktif: d.aktif },
      });
      await tx.semester.upsert({
        where: { tahunAjaranId_jenis: { tahunAjaranId: ta.id, jenis: d.jenis } },
        update: { mulai: d.mulai, selesai: d.selesai, ...(d.aktif ? { aktif: true } : {}) },
        create: { tahunAjaranId: ta.id, jenis: d.jenis, mulai: d.mulai, selesai: d.selesai, aktif: d.aktif },
      });
    }
  };
  return r;
}

async function rencanaMapel(baris: Baris[]): Promise<Rencana> {
  const r = kosong();
  const jurusan = new Map((await db.jurusan.findMany()).map((j) => [j.kode, j.id]));
  const ada = new Set((await db.mapel.findMany()).map((m) => m.kode));
  const KELOMPOK = ["Umum", "Kejuruan", "Muatan Lokal"];
  const dalamBerkas = new Set<string>();
  const data: { kode: string; nama: string; kelompok: string; jurusanId: number | null }[] = [];
  for (const { nomor, data: b } of baris) {
    const awal = r.galat.length;
    const kode = b.kode.toUpperCase();
    if (!kode) r.galat.push({ baris: nomor, kolom: "kode", pesan: "Kode wajib diisi." });
    if (!b.nama) r.galat.push({ baris: nomor, kolom: "nama", pesan: "Nama wajib diisi." });
    const kel = KELOMPOK.find((k) => k.toLowerCase() === (b.kelompok || "umum").toLowerCase());
    if (!kel) r.galat.push({ baris: nomor, kolom: "kelompok", pesan: `Kelompok '${b.kelompok}' tidak dikenal. Pilih: ${KELOMPOK.join(", ")}.` });
    const kj = b.kode_jurusan.toUpperCase();
    if (kj && !jurusan.has(kj)) r.galat.push({ baris: nomor, kolom: "kode_jurusan", pesan: `Jurusan '${kj}' tidak ditemukan. Impor data Jurusan lebih dulu.` });
    if (kode && dalamBerkas.has(kode)) r.galat.push({ baris: nomor, kolom: "kode", pesan: `Kode '${kode}' muncul lebih dari sekali di berkas.` });
    if (r.galat.length > awal) continue;
    dalamBerkas.add(kode);
    ada.has(kode) ? r.diperbarui++ : r.dibuat++;
    data.push({ kode, nama: b.nama, kelompok: kel!, jurusanId: kj ? jurusan.get(kj)! : null });
  }
  r.jalankan = async (tx) => {
    for (const d of data) await tx.mapel.upsert({ where: { kode: d.kode }, update: { nama: d.nama, kelompok: d.kelompok, jurusanId: d.jurusanId }, create: d });
  };
  return r;
}

async function rencanaRombel(baris: Baris[]): Promise<Rencana> {
  const r = kosong();
  const jurusan = new Map((await db.jurusan.findMany()).map((j) => [j.kode, j.id]));
  const tahun = new Map((await db.tahunAjaran.findMany()).map((t) => [t.nama, t.id]));
  const ada = new Set((await db.rombel.findMany({ include: { tahunAjaran: true } })).map((x) => `${x.tahunAjaran.nama}|${x.nama}`));
  const dalamBerkas = new Set<string>();
  const data: { nama: string; tingkat: number; jurusanId: number; tahunAjaranId: number }[] = [];
  for (const { nomor, data: b } of baris) {
    const awal = r.galat.length;
    if (!b.nama) r.galat.push({ baris: nomor, kolom: "nama", pesan: "Nama rombel wajib diisi." });
    if (!tahun.has(b.tahun_ajaran)) r.galat.push({ baris: nomor, kolom: "tahun_ajaran", pesan: `Tahun ajaran '${b.tahun_ajaran}' tidak ditemukan. Impor Tahun Ajaran lebih dulu.` });
    const tingkat = Number(b.tingkat);
    if (![10, 11, 12].includes(tingkat)) r.galat.push({ baris: nomor, kolom: "tingkat", pesan: "Tingkat harus 10, 11, atau 12." });
    const kj = b.kode_jurusan.toUpperCase();
    if (!jurusan.has(kj)) r.galat.push({ baris: nomor, kolom: "kode_jurusan", pesan: `Jurusan '${b.kode_jurusan}' tidak ditemukan.` });
    const kunci = `${b.tahun_ajaran}|${b.nama}`;
    if (dalamBerkas.has(kunci)) r.galat.push({ baris: nomor, kolom: "nama", pesan: `Rombel '${b.nama}' muncul lebih dari sekali untuk tahun ajaran yang sama.` });
    if (r.galat.length > awal) continue;
    dalamBerkas.add(kunci);
    ada.has(kunci) ? r.diperbarui++ : r.dibuat++;
    data.push({ nama: b.nama, tingkat, jurusanId: jurusan.get(kj)!, tahunAjaranId: tahun.get(b.tahun_ajaran)! });
  }
  r.jalankan = async (tx) => {
    for (const d of data)
      await tx.rombel.upsert({
        where: { tahunAjaranId_nama: { tahunAjaranId: d.tahunAjaranId, nama: d.nama } },
        update: { tingkat: d.tingkat, jurusanId: d.jurusanId },
        create: d,
      });
  };
  return r;
}

async function rencanaGuru(baris: Baris[]): Promise<Rencana> {
  const r = kosong();
  const jurusan = new Map((await db.jurusan.findMany()).map((j) => [j.kode, j.id]));
  const penggunaAda = await db.pengguna.findMany({ select: { id: true, email: true, nip: true } });
  const perEmail = new Map(penggunaAda.map((p) => [p.email, p]));
  const perNip = new Map(penggunaAda.filter((p) => p.nip).map((p) => [p.nip as string, p]));
  const emailBerkas = new Set<string>();
  const nipBerkas = new Set<string>();
  type D = { nama: string; email: string; nip: string | null; nuptk: string | null; induk: number | null; kajur: number | null; id?: string; password?: string };
  const data: D[] = [];

  for (const { nomor, data: b } of baris) {
    const awal = r.galat.length;
    const email = b.email.toLowerCase();
    if (!b.nama) r.galat.push({ baris: nomor, kolom: "nama", pesan: "Nama wajib diisi." });
    if (!RE_EMAIL.test(email)) r.galat.push({ baris: nomor, kolom: "email", pesan: `Email '${b.email}' tidak valid.` });
    if (emailBerkas.has(email)) r.galat.push({ baris: nomor, kolom: "email", pesan: `Email '${email}' muncul lebih dari sekali di berkas.` });
    const nip = b.nip || null;
    if (nip) {
      if (!/^\d{8,20}$/.test(nip)) r.galat.push({ baris: nomor, kolom: "nip", pesan: "NIP harus berupa angka 8-20 digit." });
      if (nipBerkas.has(nip)) r.galat.push({ baris: nomor, kolom: "nip", pesan: `NIP '${nip}' muncul lebih dari sekali di berkas.` });
      const pemilik = perNip.get(nip);
      if (pemilik && pemilik.email !== email) r.galat.push({ baris: nomor, kolom: "nip", pesan: `NIP '${nip}' sudah dipakai akun lain.` });
    }
    const induk = b.kode_jurusan_induk.toUpperCase();
    if (induk && !jurusan.has(induk)) r.galat.push({ baris: nomor, kolom: "kode_jurusan_induk", pesan: `Jurusan '${b.kode_jurusan_induk}' tidak ditemukan.` });
    const kajur = b.kajur_jurusan.toUpperCase();
    if (kajur && !jurusan.has(kajur)) r.galat.push({ baris: nomor, kolom: "kajur_jurusan", pesan: `Jurusan '${b.kajur_jurusan}' tidak ditemukan.` });
    if (r.galat.length > awal) continue;
    emailBerkas.add(email);
    if (nip) nipBerkas.add(nip);
    const lama = perEmail.get(email);
    lama ? r.diperbarui++ : r.dibuat++;
    data.push({ nama: b.nama, email, nip, nuptk: b.nuptk || null, induk: induk ? jurusan.get(induk)! : null, kajur: kajur ? jurusan.get(kajur)! : null, id: lama?.id });
  }

  r.jalankan = async (tx) => {
    const peranGuru = await tx.peran.upsert({ where: { kode: "GURU" }, update: {}, create: { kode: "GURU", nama: "Guru" } });
    const peranKajur = await tx.peran.upsert({ where: { kode: "KAJUR" }, update: {}, create: { kode: "KAJUR", nama: "Kajur" } });
    for (const d of data) {
      let id = d.id;
      if (id) {
        await tx.pengguna.update({ where: { id }, data: { nama: d.nama, nip: d.nip } });
      } else {
        const password = generatePasswordSementara();
        const p = await tx.pengguna.create({
          data: { nama: d.nama, email: d.email, nip: d.nip, passwordHash: await hashPassword(password), wajibGantiPassword: true },
        });
        id = p.id;
        r.passwordBaru.push({ nama: d.nama, email: d.email, password });
      }
      await tx.guru.upsert({ where: { penggunaId: id }, update: { nuptk: d.nuptk, jurusanIndukId: d.induk }, create: { penggunaId: id, nuptk: d.nuptk, jurusanIndukId: d.induk } });
      const sudahGuru = await tx.peranPengguna.findFirst({ where: { penggunaId: id, peranId: peranGuru.id } });
      if (!sudahGuru) await tx.peranPengguna.create({ data: { penggunaId: id, peranId: peranGuru.id } });
      if (d.kajur) {
        const sudah = await tx.peranPengguna.findFirst({ where: { penggunaId: id, peranId: peranKajur.id, jurusanId: d.kajur } });
        if (!sudah) await tx.peranPengguna.create({ data: { penggunaId: id, peranId: peranKajur.id, jurusanId: d.kajur } });
      }
    }
  };
  return r;
}

async function rencanaPengampu(baris: Baris[]): Promise<Rencana> {
  const r = kosong();
  const semester = new Map((await db.semester.findMany({ include: { tahunAjaran: true } })).map((s) => [`${s.tahunAjaran.nama}|${s.jenis}`, s]));
  const guru = new Map((await db.guru.findMany({ include: { pengguna: true } })).map((g) => [g.pengguna.email, g.penggunaId]));
  const mapel = new Map((await db.mapel.findMany()).map((m) => [m.kode, m.id]));
  const rombel = new Map((await db.rombel.findMany()).map((x) => [`${x.tahunAjaranId}|${x.nama}`, x.id]));
  const ada = new Set((await db.pengampu.findMany()).map((p) => `${p.semesterId}|${p.mapelId}|${p.rombelId}`));
  const dalamBerkas = new Set<string>();
  const data: { semesterId: number; guruId: string; mapelId: number; rombelId: number }[] = [];

  for (const { nomor, data: b } of baris) {
    const awal = r.galat.length;
    const sem = semester.get(`${b.tahun_ajaran}|${b.semester.toUpperCase()}`);
    if (!sem) r.galat.push({ baris: nomor, kolom: "semester", pesan: `Semester ${b.semester} ${b.tahun_ajaran} tidak ditemukan.` });
    const guruId = guru.get(b.email_guru.toLowerCase());
    if (!guruId) r.galat.push({ baris: nomor, kolom: "email_guru", pesan: `Guru dengan email '${b.email_guru}' tidak ditemukan. Impor Guru lebih dulu.` });
    const mapelId = mapel.get(b.kode_mapel.toUpperCase());
    if (!mapelId) r.galat.push({ baris: nomor, kolom: "kode_mapel", pesan: `Mapel '${b.kode_mapel}' tidak ditemukan.` });
    const rombelId = sem ? rombel.get(`${sem.tahunAjaranId}|${b.nama_rombel}`) : undefined;
    if (sem && !rombelId) r.galat.push({ baris: nomor, kolom: "nama_rombel", pesan: `Rombel '${b.nama_rombel}' tidak ada pada tahun ajaran ${b.tahun_ajaran}.` });
    if (r.galat.length > awal) continue;
    const kunci = `${sem!.id}|${mapelId}|${rombelId}`;
    if (dalamBerkas.has(kunci)) { r.galat.push({ baris: nomor, pesan: `Mapel ${b.kode_mapel} di rombel ${b.nama_rombel} sudah punya pengampu lain di berkas ini.` }); continue; }
    dalamBerkas.add(kunci);
    ada.has(kunci) ? r.diperbarui++ : r.dibuat++;
    data.push({ semesterId: sem!.id, guruId: guruId!, mapelId: mapelId!, rombelId: rombelId! });
  }
  r.jalankan = async (tx) => {
    for (const d of data)
      await tx.pengampu.upsert({
        where: { semesterId_mapelId_rombelId: { semesterId: d.semesterId, mapelId: d.mapelId, rombelId: d.rombelId } },
        update: { guruId: d.guruId },
        create: d,
      });
    // Pengampu menentukan kewajiban: buat kewajiban untuk dokumen wajib yang sudah ditetapkan.
    for (const semesterId of new Set(data.map((d) => d.semesterId))) await buatKewajibanSemester(tx, semesterId);
  };
  return r;
}

const PERENCANA: Record<JenisImpor, (b: Baris[]) => Promise<Rencana>> = {
  jurusan: rencanaJurusan,
  "tahun-ajaran": rencanaTahunAjaran,
  mapel: rencanaMapel,
  rombel: rencanaRombel,
  guru: rencanaGuru,
  pengampu: rencanaPengampu,
};

/**
 * Memvalidasi (dan bila `terapkan`, menyimpan) satu berkas CSV.
 * Semua-atau-tidak-sama-sekali: bila ada satu galat, tidak ada data yang disimpan.
 */
export async function prosesImpor(jenis: JenisImpor, teks: string, opsi: { terapkan: boolean; oleh: string }): Promise<HasilImpor> {
  const kosongHasil: HasilImpor = { ok: false, diterapkan: false, galat: [], jumlahBaris: 0, dibuat: 0, diperbarui: 0, passwordBaru: [] };
  const parsed = parseCsv(teks, DEFINISI[jenis].kolom);
  if (!parsed.ok) return { ...kosongHasil, galat: parsed.galat };

  const rencana = await PERENCANA[jenis](parsed.baris);
  const galat = rencana.galat.sort((a, b) => a.baris - b.baris);
  const dasar = { ...kosongHasil, jumlahBaris: parsed.baris.length, galat, dibuat: rencana.dibuat, diperbarui: rencana.diperbarui };
  if (galat.length) return dasar;

  if (!opsi.terapkan) return { ...dasar, ok: true };

  await db.$transaction(
    async (tx) => {
      await rencana.jalankan(tx);
      await tx.logImpor.create({ data: { jenis, oleh: opsi.oleh, barisOk: parsed.baris.length, barisGagal: 0 } });
    },
    { timeout: 120_000 },
  );
  if (jenis === "tahun-ajaran") hapusCache("semester:");
  return { ...dasar, ok: true, diterapkan: true, passwordBaru: rencana.passwordBaru };
}
