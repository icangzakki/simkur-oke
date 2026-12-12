import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { resetPassword, ubahAkun } from "../actions";
import { FormAkun } from "../form-akun";
import { TombolReset } from "../tombol-reset";

export const metadata = { title: "Ubah Akun" };

export default async function UbahAkun({ params }: { params: Promise<{ id: string }> }) {
  await wajibPeran("ADMIN");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [p, jurusan] = await Promise.all([
    db.pengguna.findUnique({ where: { id }, include: { peran: { include: { peran: true } } } }),
    db.jurusan.findMany({ orderBy: { nama: "asc" }, select: { id: true, nama: true } }),
  ]);
  if (!p) notFound();

  return (
    <>
      <JudulHalaman judul={p.nama} deskripsi={p.email} />
      <section className="kartu mb-4">
        <FormAkun
          tampilAktif
          aksi={ubahAkun.bind(null, id)}
          jurusan={jurusan}
          awal={{
            nama: p.nama, email: p.email, nip: p.nip ?? "", aktif: p.aktif,
            peran: [...new Set(p.peran.map((x) => x.peran.kode))],
            kajurJurusan: p.peran.filter((x) => x.jurusanId).map((x) => x.jurusanId as number),
          }}
        />
      </section>
      <section className="kartu">
        <h2 className="mb-2 font-semibold">Keamanan</h2>
        <TombolReset aksi={resetPassword.bind(null, id)} />
      </section>
    </>
  );
}
