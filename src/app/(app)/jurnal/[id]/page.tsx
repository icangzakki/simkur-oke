import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { wajibLogin } from "@/server/session";
import { JudulHalaman } from "@/components/ui";
import { dateKeYmd, formatTanggalLengkap } from "@/lib/wita";
import { bolehLihatJurnal, jurnalTerkunci } from "@/modules/jurnal/jurnal";
import { bacaPengaturanJurnal } from "@/modules/jurnal/pengaturan";
import { LABEL_KATEGORI_KENDALA, LABEL_STATUS_JURNAL } from "@/modules/jurnal/status";
import { fmtWita } from "@/modules/supervisi/status";
import { aksiBukaKunciJurnal } from "./actions";
import { FormBukaJurnal } from "./form-buka";

export const metadata = { title: "Detail Jurnal Mengajar" };

export default async function DetailJurnal({ params }: { params: Promise<{ id: string }> }) {
  const pengguna = await wajibLogin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const [j, pengaturan] = await Promise.all([
    db.jurnal.findUnique({
      where: { id },
      include: {
        jadwalSlot: { include: { mapel: true, rombel: { include: { jurusan: true } } } },
        guruTerjadwal: { include: { pengguna: { select: { nama: true } } } },
        guruPengisi: { include: { pengguna: { select: { nama: true } } } },
        kewajiban: { include: { dokumenWajib: { include: { jenisDokumen: true } } } },
      },
    }),
    bacaPengaturanJurnal(),
  ]);

  if (!j || !bolehLihatJurnal(pengguna, { guruPengisiId: j.guruPengisiId, guruTerjadwalId: j.guruTerjadwalId, jurusanId: j.jadwalSlot.rombel.jurusanId })) {
    notFound();
  }

  const terkunci = jurnalTerkunci(j, pengaturan.jendelaEditMenit);
  const tgl = dateKeYmd(j.tanggal);
  const bolehAudit = pengguna.peran.includes("WAKA_KURIKULUM") || pengguna.peran.includes("KEPSEK");
  const log = bolehAudit ? await db.jurnalLog.findMany({ where: { entitas: "JURNAL", entitasId: String(j.id) }, orderBy: { id: "desc" } }) : [];
  const aktorMap = new Map(
    (await db.pengguna.findMany({ where: { id: { in: [...new Set(log.map((l) => l.aktorId))] } }, select: { id: true, nama: true } })).map((p) => [p.id, p.nama]),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <JudulHalaman
        judul={`${j.jadwalSlot.rombel.nama} · ${j.jadwalSlot.mapel.nama}`}
        deskripsi={`${formatTanggalLengkap(tgl)} · Jam ke-${j.jadwalSlot.jamKe} (${j.jadwalSlot.jamMulai}–${j.jadwalSlot.jamSelesai} WITA)`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${j.status === "TERKIRIM" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
          {LABEL_STATUS_JURNAL[j.status]}
        </span>
        {j.sebagaiPengganti && <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">Sebagai Guru Pengganti</span>}
        {j.terlambat && <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">Terlambat</span>}
        {terkunci && <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">🔒 Terkunci</span>}
        {!terkunci && j.guruPengisiId === pengguna.id && (
          <Link href={`/guru/jurnal/isi/${j.jadwalSlotId}?tanggal=${tgl}`} className="tombol min-h-9 px-3 text-xs">Edit jurnal</Link>
        )}
      </div>

      <section className="kartu space-y-3 text-sm">
        <p className="text-slate-600">
          Diisi oleh: <b>{j.guruPengisi.pengguna.nama}</b>
          {j.sebagaiPengganti && <> (menggantikan {j.guruTerjadwal.pengguna.nama})</>}
        </p>

        {j.terlaksana ? (
          <>
            <div><h3 className="text-xs font-bold text-slate-500 uppercase">Materi / Topik</h3><p className="mt-1">{j.materi || "-"}</p></div>
            <div><h3 className="text-xs font-bold text-slate-500 uppercase">Ringkasan Kegiatan</h3><p className="mt-1 whitespace-pre-wrap">{j.ringkasan || "-"}</p></div>
            <div className="grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center">
              <div><div className="text-lg font-bold text-emerald-700">{j.hadir}</div><div className="text-xs text-slate-500">Hadir</div></div>
              <div><div className="text-lg font-bold text-amber-700">{j.sakit}</div><div className="text-xs text-slate-500">Sakit</div></div>
              <div><div className="text-lg font-bold text-blue-700">{j.izin}</div><div className="text-xs text-slate-500">Izin</div></div>
              <div><div className="text-lg font-bold text-rose-700">{j.alfa}</div><div className="text-xs text-slate-500">Alfa</div></div>
            </div>
            {j.namaTidakHadir && <div><h3 className="text-xs font-bold text-slate-500 uppercase">Siswa Tidak Hadir</h3><p className="mt-1">{j.namaTidakHadir}</p></div>}
            {j.kendala && <div><h3 className="text-xs font-bold text-slate-500 uppercase">Kendala</h3><p className="mt-1 whitespace-pre-wrap">{j.kendala}</p></div>}
            {j.kewajiban && (
              <div>
                <h3 className="text-xs font-bold text-slate-500 uppercase">Tautan Perangkat Ajar</h3>
                <Link href={`/dokumen/${j.kewajiban.id}`} className="mt-1 inline-block font-semibold text-brand-600 hover:underline">
                  {j.kewajiban.dokumenWajib.jenisDokumen.nama} →
                </Link>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
            <p className="font-semibold text-rose-800">Pembelajaran Tidak Terlaksana — {j.kategoriTidakTerlaksana ? LABEL_KATEGORI_KENDALA[j.kategoriTidakTerlaksana] : ""}</p>
            <p className="mt-1 whitespace-pre-wrap text-rose-900">{j.alasanTidakTerlaksana}</p>
          </div>
        )}
      </section>

      {terkunci && pengguna.peran.includes("WAKA_KURIKULUM") && (
        <section className="kartu border-l-4 border-amber-500">
          <h2 className="mb-2 font-semibold text-amber-800">Buka Kunci Jurnal (Waka Kurikulum)</h2>
          <FormBukaJurnal aksi={aksiBukaKunciJurnal.bind(null, j.id)} />
        </section>
      )}

      {bolehAudit && log.length > 0 && (
        <section className="kartu">
          <h2 className="mb-3 font-semibold">Jejak Audit Jurnal</h2>
          <ol className="space-y-2 text-xs">
            {log.map((l) => (
              <li key={String(l.id)} className="border-l-2 border-brand-100 pl-2.5">
                <p className="font-semibold">{l.aksi}</p>
                <p className="text-slate-500">{aktorMap.get(l.aktorId)} ({l.peranAktor}) · {fmtWita(l.dibuatAt)}</p>
                {l.alasan && <p className="mt-1 rounded bg-slate-50 p-1.5">Alasan: {l.alasan}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
