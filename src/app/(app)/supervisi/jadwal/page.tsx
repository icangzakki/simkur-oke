import Link from "next/link";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { NAMA_PERAN } from "@/lib/menu";
import { namaSemester } from "@/modules/perangkat-ajar/dashboard";
import { cakupanSupervisi } from "@/modules/supervisi/akses";
import { fmtJamWita, fmtTanggalWita, LABEL_STATUS_SUPERVISI, WARNA_STATUS_SUPERVISI } from "@/modules/supervisi/status";
import { aksiBuatJadwal } from "./actions";
import { FormJadwal, type OpsiSubjek } from "./form-jadwal";

export const metadata = { title: "Jadwal Supervisi" };

export default async function HalamanJadwalSupervisi() {
  const pengguna = await wajibPeran("WAKA_KURIKULUM", "KAJUR", "KEPSEK");
  const semester = await db.semester.findFirst({ where: { aktif: true }, include: { tahunAjaran: true } });
  if (!semester) {
    return (
      <>
        <JudulHalaman judul="Jadwal Supervisi" />
        <p className="kartu text-sm">Belum ada semester aktif.</p>
      </>
    );
  }

  const cakupan = cakupanSupervisi(pengguna);
  const [jenis, instrumen, semuaPengguna, pengampu, jadwal] = await Promise.all([
    db.supervisiJenis.findMany({ where: { aktif: true }, orderBy: { id: "asc" } }),
    db.supervisiInstrumen.findMany({ where: { status: "TERBIT" }, include: { seri: true }, orderBy: [{ seriId: "asc" }, { versi: "desc" }] }),
    db.pengguna.findMany({ where: { aktif: true }, include: { peran: { include: { peran: true } }, guru: true }, orderBy: { nama: "asc" } }),
    db.pengampu.findMany({ where: { semesterId: semester.id }, include: { mapel: true, rombel: true }, orderBy: [{ mapel: { nama: "asc" } }, { rombel: { nama: "asc" } }] }),
    cakupan
      ? db.supervisi.findMany({
          where: { AND: [cakupan, { semesterId: semester.id }] },
          include: {
            jenis: true,
            subjek: { select: { nama: true } },
            penilai: { select: { nama: true } },
            pengampu: { include: { mapel: true, rombel: true } },
            jurusan: true,
          },
          orderBy: { mulai: "asc" },
        })
      : [],
  ]);

  // Susun pilihan subjek sesuai kewenangan penjadwalan peran
  const opsiSubjek: OpsiSubjek[] = [];
  const adalahKepsek = pengguna.peran.includes("KEPSEK");
  const adalahWaka = pengguna.peran.includes("WAKA_KURIKULUM");
  const adalahKajur = pengguna.peran.includes("KAJUR");

  for (const p of semuaPengguna) {
    if (p.id === pengguna.id) continue;
    const kodePeran = new Set(p.peran.map((x) => x.peran.kode));
    if (adalahKepsek && kodePeran.has("WAKA_KURIKULUM")) {
      opsiSubjek.push({ id: p.id, nama: p.nama, peran: "WAKA_KURIKULUM", labelPeran: "Waka Kurikulum", jurusanIds: [] });
    }
    if (adalahKepsek && kodePeran.has("KAJUR")) {
      opsiSubjek.push({
        id: p.id, nama: p.nama, peran: "KAJUR", labelPeran: "Kajur",
        jurusanIds: p.peran.filter((x) => x.jurusanId).map((x) => x.jurusanId as number),
      });
    }
    if ((adalahWaka || adalahKajur) && kodePeran.has("GURU")) {
      const jur = p.guru?.jurusanIndukId ? [p.guru.jurusanIndukId] : [];
      const jurPengampu = pengampu.filter((x) => x.guruId === p.id).map((x) => x.rombel.jurusanId);
      const semuaJur = [...new Set([...jur, ...jurPengampu])];
      if (adalahWaka || semuaJur.some((j) => pengguna.jurusanKajur.includes(j))) {
        opsiSubjek.push({ id: p.id, nama: p.nama, peran: "GURU", labelPeran: "Guru", jurusanIds: semuaJur });
      }
    }
  }

  const opsiPenilai = semuaPengguna
    .filter((p) => {
      const ks = new Set(p.peran.map((x) => x.peran.kode));
      if (adalahKepsek && ks.has("KEPSEK")) return true;
      if (adalahWaka && (ks.has("WAKA_KURIKULUM") || ks.has("KAJUR"))) return true;
      if (adalahKajur && p.id === pengguna.id) return true;
      return false;
    })
    .map((p) => ({
      id: p.id, nama: p.nama,
      peran: [...new Set(p.peran.map((x) => x.peran.kode))],
      jurusanKajur: p.peran.filter((x) => x.peran.kode === "KAJUR" && x.jurusanId).map((x) => x.jurusanId as number),
    }));

  // Kelompokkan jadwal berdasarkan tanggal WITA (agenda mobile-first)
  const perTanggal = new Map<string, typeof jadwal>();
  for (const j of jadwal) {
    const tgl = fmtTanggalWita(j.mulai);
    const arr = perTanggal.get(tgl) ?? [];
    arr.push(j);
    perTanggal.set(tgl, arr);
  }

  return (
    <>
      <JudulHalaman judul="Jadwal Supervisi" deskripsi={`Semester ${namaSemester(semester)}. Sistem mendeteksi bentrok waktu penilai maupun subjek secara otomatis.`} />

      <section className="kartu mb-4">
        <h2 className="mb-3 font-semibold">Tambah jadwal baru</h2>
        {opsiSubjek.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada subjek yang sesuai cakupan peran Anda.</p>
        ) : (
          <FormJadwal
            semesterId={semester.id}
            jenis={jenis}
            instrumen={instrumen.map((i) => ({ id: i.id, nama: `${i.seri.nama} (v${i.versi})`, jenisId: i.seri.jenisId, peranSasaran: i.seri.peranSasaran }))}
            subjek={opsiSubjek}
            penilai={opsiPenilai}
            pengampu={pengampu.map((p) => ({ id: p.id, guruId: p.guruId, label: `${p.mapel.nama} · ${p.rombel.nama}` }))}
            aksi={aksiBuatJadwal}
          />
        )}
      </section>

      <section className="kartu">
        <h2 className="mb-3 font-semibold">Daftar jadwal semester ini ({jadwal.length})</h2>
        {jadwal.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada jadwal supervisi.</p>
        ) : (
          <div className="space-y-4">
            {[...perTanggal.entries()].map(([tgl, items]) => (
              <div key={tgl}>
                <h3 className="mb-2 text-xs font-bold tracking-wide text-slate-500 uppercase">{tgl}</h3>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {items.map((j) => {
                    const tujuan = j.penilaiId === pengguna.id && (j.status === "DIJADWALKAN" || j.status === "DRAF")
                      ? `/supervisi/tugas/${j.id}/nilai`
                      : `/supervisi/${j.id}`;
                    return (
                      <li key={j.id}>
                        <Link href={tujuan} className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm hover:bg-slate-50">
                          <div className="min-w-0">
                            <p className="font-medium">
                              {fmtJamWita(j.mulai)}–{fmtJamWita(j.selesai)} · {j.subjek.nama}
                              <span className="ml-1.5 text-xs text-slate-500">({NAMA_PERAN[j.peranSubjek]})</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {j.jenis.nama}{j.pengampu ? ` · ${j.pengampu.mapel.nama} (${j.pengampu.rombel.nama})` : ""} · Penilai: {j.penilai.nama}
                            </p>
                          </div>
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_STATUS_SUPERVISI[j.status]}`}>
                            {LABEL_STATUS_SUPERVISI[j.status]}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
