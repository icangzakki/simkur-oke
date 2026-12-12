import type { Prisma, UkuranKertas } from "@prisma/client";
import { db } from "@/server/db";
import { denganCache, hapusCache } from "@/server/cache";
import { bacaDataUriGambar } from "@/server/storage";

export type MarginMm = { atas: number; bawah: number; kiri: number; kanan: number };

export type PengaturanDokumenLengkap = {
  id: number | null;
  tahunAjaranId: number;
  namaSekolah: string;
  kodeSekolah: string;
  alamat: string;
  kontak: string;
  kotaTempat: string;
  logoKunci: string | null;
  kopGambarKunci: string | null;
  namaKepsek: string;
  nipKepsek: string;
  namaWaka: string;
  nipWaka: string;
  polaNomor: string;
  resetNomor: "TAHUN" | "BULAN";
  ukuranKertas: UkuranKertas;
  marginMm: MarginMm;
  fontResmi: string;
  ttdKajur: Record<number, { nama: string; nip: string }>;
};

export const MARGIN_BAWAAN: MarginMm = { atas: 18, bawah: 18, kiri: 20, kanan: 15 };

export async function bacaPengaturanDokumen(tahunAjaranId?: number): Promise<PengaturanDokumenLengkap> {
  const ta = tahunAjaranId
    ? await db.tahunAjaran.findUnique({ where: { id: tahunAjaranId } })
    : (await db.tahunAjaran.findFirst({ where: { aktif: true } })) ?? (await db.tahunAjaran.findFirst({ orderBy: { id: "desc" } }));
  const taId = ta?.id ?? 0;

  return denganCache(`laporan:pengaturan:${taId}`, async () => {
    const p = taId
      ? await db.laporanPengaturanDokumen.findUnique({ where: { tahunAjaranId: taId }, include: { ttdKajur: true } })
      : null;

    // Fallback nama Kepsek/Waka dari akun aktif jika pengaturan belum diisi
    let kepsekDefault = { nama: "Kepala Sekolah", nip: "-" };
    let wakaDefault = { nama: "Waka Kurikulum", nip: "-" };
    const kajurMap: Record<number, { nama: string; nip: string }> = {};

    if (!p) {
      const [kepsek, waka, kajurList] = await Promise.all([
        db.peranPengguna.findFirst({ where: { peran: { kode: "KEPSEK" }, pengguna: { aktif: true } }, include: { pengguna: { select: { nama: true, nip: true } } } }),
        db.peranPengguna.findFirst({ where: { peran: { kode: "WAKA_KURIKULUM" }, pengguna: { aktif: true } }, include: { pengguna: { select: { nama: true, nip: true } } } }),
        db.peranPengguna.findMany({ where: { peran: { kode: "KAJUR" }, jurusanId: { not: null }, pengguna: { aktif: true } }, include: { pengguna: { select: { nama: true, nip: true } } } }),
      ]);
      if (kepsek) kepsekDefault = { nama: kepsek.pengguna.nama, nip: kepsek.pengguna.nip ?? "-" };
      if (waka) wakaDefault = { nama: waka.pengguna.nama, nip: waka.pengguna.nip ?? "-" };
      for (const k of kajurList) {
        if (k.jurusanId) kajurMap[k.jurusanId] = { nama: k.pengguna.nama, nip: k.pengguna.nip ?? "-" };
      }
    } else {
      for (const k of p.ttdKajur) kajurMap[k.jurusanId] = { nama: k.nama, nip: k.nip };
    }

    const m = (p?.marginMm as Partial<MarginMm> | null) ?? {};
    return {
      id: p?.id ?? null,
      tahunAjaranId: taId,
      namaSekolah: p?.namaSekolah ?? "SMK Negeri Contoh",
      kodeSekolah: p?.kodeSekolah ?? "SMK",
      alamat: p?.alamat ?? "Jl. Pendidikan No. 1",
      kontak: p?.kontak ?? "Telp. (0511) 000000 · Email: info@sekolah.sch.id",
      kotaTempat: p?.kotaTempat ?? "Banjarmasin",
      logoKunci: p?.logoKunci ?? null,
      kopGambarKunci: p?.kopGambarKunci ?? null,
      namaKepsek: p?.namaKepsek ?? kepsekDefault.nama,
      nipKepsek: p?.nipKepsek ?? kepsekDefault.nip,
      namaWaka: p?.namaWaka ?? wakaDefault.nama,
      nipWaka: p?.nipWaka ?? wakaDefault.nip,
      polaNomor: p?.polaNomor ?? "{urut:3}/{kode}/{bulan_romawi}/{tahun}",
      resetNomor: p?.resetNomor === "BULAN" ? "BULAN" : "TAHUN",
      ukuranKertas: p?.ukuranKertas ?? "A4",
      marginMm: {
        atas: Number(m.atas ?? MARGIN_BAWAAN.atas),
        bawah: Number(m.bawah ?? MARGIN_BAWAAN.bawah),
        kiri: Number(m.kiri ?? MARGIN_BAWAAN.kiri),
        kanan: Number(m.kanan ?? MARGIN_BAWAAN.kanan),
      },
      fontResmi: p?.fontResmi ?? "Liberation Serif",
      ttdKajur: kajurMap,
    };
  });
}

export async function muatGambarPengaturan(p: PengaturanDokumenLengkap) {
  const [logoDataUri, kopGambarDataUri] = await Promise.all([
    bacaDataUriGambar(p.logoKunci),
    bacaDataUriGambar(p.kopGambarKunci),
  ]);
  return { logoDataUri, kopGambarDataUri };
}

export async function simpanPengaturanDokumen(
  wakaId: string,
  data: {
    tahunAjaranId: number;
    namaSekolah: string;
    kodeSekolah: string;
    alamat: string;
    kontak: string;
    kotaTempat: string;
    logoKunci?: string | null;
    kopGambarKunci?: string | null;
    namaKepsek: string;
    nipKepsek: string;
    namaWaka: string;
    nipWaka: string;
    polaNomor: string;
    resetNomor: "TAHUN" | "BULAN";
    ukuranKertas: UkuranKertas;
    marginMm: MarginMm;
    fontResmi: string;
    ttdKajur: { jurusanId: number; nama: string; nip: string }[];
  },
) {
  await db.$transaction(async (tx) => {
    const lama = await tx.laporanPengaturanDokumen.findUnique({ where: { tahunAjaranId: data.tahunAjaranId } });
    const record = await tx.laporanPengaturanDokumen.upsert({
      where: { tahunAjaranId: data.tahunAjaranId },
      update: {
        namaSekolah: data.namaSekolah.trim(),
        kodeSekolah: data.kodeSekolah.trim().toUpperCase(),
        alamat: data.alamat.trim(),
        kontak: data.kontak.trim(),
        kotaTempat: data.kotaTempat.trim(),
        ...(data.logoKunci !== undefined ? { logoKunci: data.logoKunci } : {}),
        ...(data.kopGambarKunci !== undefined ? { kopGambarKunci: data.kopGambarKunci } : {}),
        namaKepsek: data.namaKepsek.trim(),
        nipKepsek: data.nipKepsek.trim() || "-",
        namaWaka: data.namaWaka.trim(),
        nipWaka: data.nipWaka.trim() || "-",
        polaNomor: data.polaNomor.trim() || "{urut:3}/{kode}/{bulan_romawi}/{tahun}",
        resetNomor: data.resetNomor,
        ukuranKertas: data.ukuranKertas,
        marginMm: data.marginMm as unknown as Prisma.InputJsonValue,
        fontResmi: data.fontResmi,
        diubahOleh: wakaId,
      },
      create: {
        tahunAjaranId: data.tahunAjaranId,
        namaSekolah: data.namaSekolah.trim(),
        kodeSekolah: data.kodeSekolah.trim().toUpperCase(),
        alamat: data.alamat.trim(),
        kontak: data.kontak.trim(),
        kotaTempat: data.kotaTempat.trim(),
        logoKunci: data.logoKunci ?? null,
        kopGambarKunci: data.kopGambarKunci ?? null,
        namaKepsek: data.namaKepsek.trim(),
        nipKepsek: data.nipKepsek.trim() || "-",
        namaWaka: data.namaWaka.trim(),
        nipWaka: data.nipWaka.trim() || "-",
        polaNomor: data.polaNomor.trim() || "{urut:3}/{kode}/{bulan_romawi}/{tahun}",
        resetNomor: data.resetNomor,
        ukuranKertas: data.ukuranKertas,
        marginMm: data.marginMm as unknown as Prisma.InputJsonValue,
        fontResmi: data.fontResmi,
        diubahOleh: wakaId,
      },
    });

    for (const k of data.ttdKajur) {
      if (!k.nama.trim()) continue;
      await tx.laporanTtdKajur.upsert({
        where: { pengaturanId_jurusanId: { pengaturanId: record.id, jurusanId: k.jurusanId } },
        update: { nama: k.nama.trim(), nip: k.nip.trim() || "-" },
        create: { pengaturanId: record.id, jurusanId: k.jurusanId, nama: k.nama.trim(), nip: k.nip.trim() || "-" },
      });
    }

    await tx.laporanLog.create({
      data: {
        aksi: "PENGATURAN_DIUBAH",
        kodeLaporan: "PENGATURAN",
        parameter: { tahunAjaranId: data.tahunAjaranId, sebelum: lama?.namaSekolah ?? null, sesudah: data.namaSekolah },
        aktorId: wakaId,
        peranAktor: "WAKA_KURIKULUM",
      },
    });
  });
  hapusCache("laporan:pengaturan:");
}
