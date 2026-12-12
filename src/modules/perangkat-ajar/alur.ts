import type { KodePeran, StatusKewajiban } from "@prisma/client";
import { db } from "@/server/db";
import type { KonteksPengguna } from "@/server/session";
import { muatKewajibanBerhak } from "./akses";

export type AksiStatus = "AJUKAN" | "MULAI_TELAAH" | "TERUSKAN_KE_WAKA" | "VERIFIKASI" | "SAHKAN" | "KEMBALIKAN";
export type HasilAksi = { ok: true } | { ok: false; galat: string };

const gagal = (galat: string): HasilAksi => ({ ok: false, galat });

type Langkah = { dari: StatusKewajiban; ke: StatusKewajiban; aktor: KodePeran; catatan?: string };

/**
 * Satu-satunya pintu perubahan status. Memeriksa peran, cakupan jurusan, benturan kepentingan
 * dan transisi yang sah, lalu menulis status + log dalam satu transaksi.
 */
export async function ubahStatus(pengguna: KonteksPengguna, kewajibanId: number, aksi: AksiStatus, catatanMentah?: string): Promise<HasilAksi> {
  const catatan = (catatanMentah ?? "").trim();

  return db.$transaction(async (tx) => {
    const k = await muatKewajibanBerhak(tx, pengguna, kewajibanId);
    if (!k) return gagal("Dokumen tidak ditemukan.");

    const guruId = k.pengampu.guruId;
    const jurusanId = k.pengampu.rombel.jurusanId;
    const pemilik = pengguna.id === guruId;
    const kajurJurusan = pengguna.peran.includes("KAJUR") && pengguna.jurusanKajur.includes(jurusanId);
    const peranGuru = await tx.peranPengguna.findMany({ where: { penggunaId: guruId }, include: { peran: true } });
    const guruAdalahKajurJurusan = peranGuru.some((x) => x.peran.kode === "KAJUR" && x.jurusanId === jurusanId);
    const guruAdalahWaka = peranGuru.some((x) => x.peran.kode === "WAKA_KURIKULUM");

    const langkah: Langkah[] = [];
    const dari = k.status;

    const tolakBenturan = (nama: string) => gagal(`Anda tidak dapat ${nama} dokumen milik Anda sendiri.`);

    switch (aksi) {
      case "AJUKAN": {
        if (!pemilik) return gagal("Hanya guru pemilik yang dapat mengajukan dokumen ini.");
        if (dari !== "BELUM" && dari !== "REVISI") return gagal("Dokumen ini sudah diajukan.");
        if (!k.versiTerkiniId) return gagal("Unggah berkas terlebih dahulu sebelum mengajukan.");
        langkah.push({ dari, ke: "DIAJUKAN", aktor: "GURU" });
        break;
      }
      case "MULAI_TELAAH": {
        if (!kajurJurusan) return gagal("Hanya Kajur jurusan ini yang dapat menelaah.");
        if (pemilik) return tolakBenturan("menelaah");
        if (dari !== "DIAJUKAN") return gagal("Dokumen tidak sedang menunggu telaah.");
        langkah.push({ dari, ke: "TELAAH_KAJUR", aktor: "KAJUR" });
        break;
      }
      case "TERUSKAN_KE_WAKA": {
        if (!kajurJurusan) return gagal("Hanya Kajur jurusan ini yang dapat meneruskan.");
        if (pemilik) return tolakBenturan("menelaah");
        if (dari !== "TELAAH_KAJUR") return gagal("Dokumen tidak sedang dalam telaah Kajur.");
        langkah.push({ dari, ke: "VERIFIKASI_WAKA", aktor: "KAJUR", catatan: catatan || undefined });
        break;
      }
      case "VERIFIKASI": {
        if (!pengguna.peran.includes("WAKA_KURIKULUM")) return gagal("Hanya Waka Kurikulum yang dapat memverifikasi.");
        if (pemilik) return tolakBenturan("memverifikasi");
        if (dari !== "VERIFIKASI_WAKA") return gagal("Dokumen tidak sedang menunggu verifikasi.");
        langkah.push({ dari, ke: "MENUNGGU_PENGESAHAN", aktor: "WAKA_KURIKULUM", catatan: catatan || undefined });
        break;
      }
      case "SAHKAN": {
        if (!pengguna.peran.includes("KEPSEK")) return gagal("Hanya Kepala Sekolah yang dapat mengesahkan.");
        if (pemilik) return tolakBenturan("mengesahkan");
        if (dari !== "MENUNGGU_PENGESAHAN") return gagal("Dokumen tidak sedang menunggu pengesahan.");
        langkah.push({ dari, ke: "DISAHKAN", aktor: "KEPSEK", catatan: catatan || undefined });
        break;
      }
      case "KEMBALIKAN": {
        if (!catatan) return gagal("Catatan wajib diisi saat mengembalikan dokumen untuk revisi.");
        const aktor: KodePeran | null =
          dari === "TELAAH_KAJUR" && kajurJurusan ? "KAJUR"
          : dari === "VERIFIKASI_WAKA" && pengguna.peran.includes("WAKA_KURIKULUM") ? "WAKA_KURIKULUM"
          : dari === "MENUNGGU_PENGESAHAN" && pengguna.peran.includes("KEPSEK") ? "KEPSEK"
          : null;
        if (!aktor) return gagal("Anda tidak berwenang mengembalikan dokumen pada tahap ini.");
        if (pemilik) return tolakBenturan("mengembalikan");
        langkah.push({ dari, ke: "REVISI", aktor, catatan });
        break;
      }
    }

    // Benturan kepentingan: tahap yang akan ditangani pemilik sendiri dilewati otomatis dan tercatat.
    if (aksi === "AJUKAN" && guruAdalahKajurJurusan) {
      langkah.push({ dari: "DIAJUKAN", ke: "VERIFIKASI_WAKA", aktor: "GURU", catatan: "Tahap telaah Kajur dilewati otomatis: Kajur tidak menelaah dokumennya sendiri." });
    }
    const akhirSementara = langkah.at(-1)!.ke;
    if ((aksi === "AJUKAN" || aksi === "TERUSKAN_KE_WAKA") && akhirSementara === "VERIFIKASI_WAKA" && guruAdalahWaka) {
      langkah.push({ dari: "VERIFIKASI_WAKA", ke: "MENUNGGU_PENGESAHAN", aktor: aksi === "AJUKAN" ? "GURU" : "KAJUR", catatan: "Tahap verifikasi Waka dilewati otomatis: Waka tidak memverifikasi dokumennya sendiri." });
    }

    const tujuan = langkah.at(-1)!.ke;
    // Kunci optimistis: hanya berhasil bila status belum berubah oleh orang lain.
    const diperbarui = await tx.kewajiban.updateMany({
      where: { id: k.id, status: dari },
      data: { status: tujuan, statusDiubahAt: new Date(), ...(aksi === "AJUKAN" ? { diajukanAt: new Date() } : {}) },
    });
    if (diperbarui.count !== 1) return gagal("Status dokumen baru saja berubah. Muat ulang halaman lalu coba lagi.");

    for (const l of langkah) {
      await tx.logStatus.create({
        data: { kewajibanId: k.id, versiId: k.versiTerkiniId, dariStatus: l.dari, keStatus: l.ke, aktorId: pengguna.id, peranAktor: l.aktor, catatan: l.catatan ?? null },
      });
    }
    return { ok: true };
  });
}
