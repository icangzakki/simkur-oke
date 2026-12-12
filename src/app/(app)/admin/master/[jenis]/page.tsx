import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { Ikon } from "@/components/ikon";

type Tabel = { judul: string; impor: string; kolom: string[]; baris: (string | number)[][] };

async function muat(jenis: string): Promise<Tabel | null> {
  switch (jenis) {
    case "jurusan": {
      const d = await db.jurusan.findMany({ orderBy: { kode: "asc" } });
      return { judul: "Jurusan", impor: "jurusan", kolom: ["Kode", "Nama"], baris: d.map((x) => [x.kode, x.nama]) };
    }
    case "tahun-ajaran": {
      const d = await db.semester.findMany({ orderBy: [{ tahunAjaran: { nama: "desc" } }, { jenis: "asc" }], include: { tahunAjaran: true } });
      return {
        judul: "Tahun Ajaran & Semester", impor: "tahun-ajaran", kolom: ["Tahun ajaran", "Semester", "Mulai", "Selesai", "Aktif"],
        baris: d.map((x) => [x.tahunAjaran.nama, x.jenis === "GANJIL" ? "Ganjil" : "Genap", x.mulai?.toISOString().slice(0, 10) ?? "-", x.selesai?.toISOString().slice(0, 10) ?? "-", x.aktif ? "Ya" : "-"]),
      };
    }
    case "mapel": {
      const d = await db.mapel.findMany({ orderBy: { kode: "asc" }, include: { jurusan: true } });
      return { judul: "Mata Pelajaran", impor: "mapel", kolom: ["Kode", "Nama", "Kelompok", "Jurusan"], baris: d.map((x) => [x.kode, x.nama, x.kelompok, x.jurusan?.kode ?? "Umum"]) };
    }
    case "rombel": {
      const d = await db.rombel.findMany({ orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }], include: { jurusan: true, tahunAjaran: true } });
      return { judul: "Rombel / Kelas", impor: "rombel", kolom: ["Tahun ajaran", "Rombel", "Tingkat", "Jurusan"], baris: d.map((x) => [x.tahunAjaran.nama, x.nama, x.tingkat, x.jurusan.kode]) };
    }
    case "guru": {
      const d = await db.guru.findMany({ include: { pengguna: true, jurusanInduk: true }, orderBy: { pengguna: { nama: "asc" } } });
      return { judul: "Guru", impor: "guru", kolom: ["Nama", "Email", "NIP", "Jurusan induk"], baris: d.map((x) => [x.pengguna.nama, x.pengguna.email, x.pengguna.nip ?? "-", x.jurusanInduk?.kode ?? "-"]) };
    }
    case "pengampu": {
      const d = await db.pengampu.findMany({
        where: { semester: { aktif: true } },
        include: { guru: { include: { pengguna: true } }, mapel: true, rombel: true },
        orderBy: [{ guru: { pengguna: { nama: "asc" } } }, { mapel: { nama: "asc" } }],
      });
      return { judul: "Pengampu (semester aktif)", impor: "pengampu", kolom: ["Guru", "Mapel", "Rombel"], baris: d.map((x) => [x.guru.pengguna.nama, x.mapel.nama, x.rombel.nama]) };
    }
    default:
      return null;
  }
}

export default async function HalamanMaster({ params }: { params: Promise<{ jenis: string }> }) {
  await wajibPeran("ADMIN");
  const { jenis } = await params;
  const t = await muat(jenis);
  if (!t) notFound();

  return (
    <>
      <JudulHalaman judul={t.judul} deskripsi={`${t.baris.length} data.`} />
      <div className="mb-4"><Link href={`/admin/impor?jenis=${t.impor}`} className="tombol"><Ikon nama="impor" className="size-4" /> Impor dari CSV</Link></div>
      <section className="kartu overflow-x-auto">
        {t.baris.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada data. Gunakan Impor CSV untuk mengisi.</p>
        ) : (
          <table className="tabel">
            <thead><tr>{t.kolom.map((k) => <th key={k}>{k}</th>)}</tr></thead>
            <tbody>{t.baris.map((b, i) => <tr key={i}>{b.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
