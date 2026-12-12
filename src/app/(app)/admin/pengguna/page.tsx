import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { NAMA_PERAN } from "@/lib/menu";
import { JudulHalaman } from "@/components/ui";
import { buatAkun } from "./actions";
import { FormAkun } from "./form-akun";

export const metadata = { title: "Akun Pengguna" };

export default async function HalamanPengguna() {
  await wajibPeran("ADMIN");
  // Admin hanya melihat data akun, bukan isi dokumen.
  const [pengguna, jurusan] = await Promise.all([
    db.pengguna.findMany({ orderBy: { nama: "asc" }, include: { peran: { include: { peran: true, jurusan: true } } } }),
    db.jurusan.findMany({ orderBy: { nama: "asc" }, select: { id: true, nama: true } }),
  ]);

  return (
    <>
      <JudulHalaman judul="Akun Pengguna" deskripsi="Kelola akun dan peran. Satu akun boleh memiliki lebih dari satu peran." />
      <section className="kartu mb-4 overflow-x-auto">
        <table className="tabel">
          <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th /></tr></thead>
          <tbody>
            {pengguna.map((p) => (
              <tr key={p.id}>
                <td className="font-medium">{p.nama}</td>
                <td className="text-slate-600">{p.email}</td>
                <td>{[...new Set(p.peran.map((x) => NAMA_PERAN[x.peran.kode] + (x.jurusan ? ` ${x.jurusan.kode}` : "")))].join(", ")}</td>
                <td>{p.aktif ? <span className="text-emerald-700">Aktif</span> : <span className="text-slate-400">Nonaktif</span>}</td>
                <td><Link href={`/admin/pengguna/${p.id}`} className="font-semibold text-brand-600">Ubah</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="kartu">
        <h2 className="mb-3 font-semibold">Tambah akun</h2>
        <FormAkun aksi={buatAkun} jurusan={jurusan} />
      </section>
    </>
  );
}
