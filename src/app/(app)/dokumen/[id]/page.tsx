import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { wajibPeran } from "@/server/session";
import { muatKewajibanBerhak } from "@/modules/perangkat-ajar/akses";
import { adaTerlambat, LABEL_STATUS, STATUS_DI_GURU } from "@/modules/perangkat-ajar/status";
import { LencanaStatus } from "@/components/lencana";
import { JudulHalaman } from "@/components/ui";
import { NAMA_PERAN } from "@/lib/menu";
import { jalankanAksi } from "./actions";
import { FormUnggah, PanelAksi } from "./panel";

export const metadata = { title: "Detail Dokumen" };

const fmt = (d: Date) => d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" });

export default async function DetailDokumen({ params }: { params: Promise<{ id: string }> }) {
  const pengguna = await wajibPeran("GURU", "KAJUR", "WAKA_KURIKULUM", "KEPSEK");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const k = await muatKewajibanBerhak(db, pengguna, id);
  if (!k) notFound();

  const [versi, log] = await Promise.all([
    db.versiDokumen.findMany({ where: { kewajibanId: id }, orderBy: { nomorVersi: "desc" } }),
    db.logStatus.findMany({ where: { kewajibanId: id }, orderBy: { id: "desc" } }),
  ]);
  const aktor = new Map(
    (await db.pengguna.findMany({ where: { id: { in: [...new Set(log.map((l) => l.aktorId))] } }, select: { id: true, nama: true } })).map((p) => [p.id, p.nama]),
  );

  const pemilik = pengguna.id === k.pengampu.guruId;
  const kajurJurusan = pengguna.peran.includes("KAJUR") && pengguna.jurusanKajur.includes(k.pengampu.rombel.jurusanId);
  const tombol: { aksi: string; label: string; gaya: "utama" | "bahaya" | "sekunder"; butuhCatatan?: boolean }[] = [];
  if (pemilik && STATUS_DI_GURU.includes(k.status) && k.versiTerkiniId) tombol.push({ aksi: "AJUKAN", label: "Ajukan untuk telaah", gaya: "utama" });
  if (!pemilik) {
    if (kajurJurusan && k.status === "DIAJUKAN") tombol.push({ aksi: "MULAI_TELAAH", label: "Mulai telaah", gaya: "utama" });
    if (kajurJurusan && k.status === "TELAAH_KAJUR") tombol.push({ aksi: "TERUSKAN_KE_WAKA", label: "Teruskan ke Waka", gaya: "utama" }, { aksi: "KEMBALIKAN", label: "Kembalikan (revisi)", gaya: "bahaya", butuhCatatan: true });
    if (pengguna.peran.includes("WAKA_KURIKULUM") && k.status === "VERIFIKASI_WAKA") tombol.push({ aksi: "VERIFIKASI", label: "Verifikasi", gaya: "utama" }, { aksi: "KEMBALIKAN", label: "Kembalikan (revisi)", gaya: "bahaya", butuhCatatan: true });
    if (pengguna.peran.includes("KEPSEK") && k.status === "MENUNGGU_PENGESAHAN") tombol.push({ aksi: "SAHKAN", label: "Sahkan", gaya: "utama" }, { aksi: "KEMBALIKAN", label: "Kembalikan (revisi)", gaya: "bahaya", butuhCatatan: true });
  }
  const bolehUnggah = pemilik && STATUS_DI_GURU.includes(k.status);
  const catatanRevisi = k.status === "REVISI" ? log.find((l) => l.keStatus === "REVISI") : null;

  return (
    <>
      <JudulHalaman judul={`${k.dokumenWajib.jenisDokumen.nama}`} deskripsi={`${k.pengampu.mapel.nama} · ${k.pengampu.rombel.nama} · ${k.pengampu.guru.pengguna.nama}`} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="kartu">
            <div className="flex flex-wrap items-center gap-3">
              <LencanaStatus status={k.status} />
              <span className="text-sm text-slate-600">Tenggat: {fmt(k.dokumenWajib.tenggat)}</span>
              {adaTerlambat(k.status, k.dokumenWajib.tenggat) && <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-semibold text-white">Terlambat</span>}
            </div>
            {catatanRevisi && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm">
                <p className="font-semibold text-rose-800">Catatan revisi ({aktor.get(catatanRevisi.aktorId)}, {fmt(catatanRevisi.dibuatAt)})</p>
                <p className="mt-1 whitespace-pre-wrap text-rose-900">{catatanRevisi.catatan}</p>
              </div>
            )}
          </section>

          {bolehUnggah && (
            <section className="kartu">
              <h2 className="mb-3 font-semibold">{versi.length ? "Unggah versi baru" : "Unggah berkas"}</h2>
              <FormUnggah kewajibanId={k.id} versiBerikut={(versi[0]?.nomorVersi ?? 0) + 1} />
            </section>
          )}

          {tombol.length > 0 && (
            <section className="kartu">
              <h2 className="mb-3 font-semibold">Tindakan</h2>
              <PanelAksi aksi={jalankanAksi.bind(null, k.id)} tombol={tombol} />
            </section>
          )}

          <section className="kartu">
            <h2 className="mb-3 font-semibold">Riwayat versi berkas</h2>
            {versi.length === 0 ? <p className="text-sm text-slate-500">Belum ada berkas diunggah.</p> : (
              <ul className="divide-y divide-slate-100 text-sm">
                {versi.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium">Versi {v.nomorVersi}{v.id === k.versiTerkiniId && <span className="ml-2 text-xs text-brand-600">(terkini)</span>}</p>
                      <p className="truncate text-xs text-slate-500">{v.namaAsli} · {(v.ukuranByte / 1024).toFixed(0)} KB · {fmt(v.diunggahAt)}</p>
                    </div>
                    <a href={`/api/berkas/${v.id}`} className="tombol-sekunder shrink-0">⬇ Unduh</a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="kartu h-fit">
          <h2 className="mb-3 font-semibold">Linimasa status</h2>
          {log.length === 0 ? <p className="text-sm text-slate-500">Belum ada perubahan status.</p> : (
            <ol className="space-y-3 text-sm">
              {log.map((l) => (
                <li key={String(l.id)} className="border-l-2 border-brand-100 pl-3">
                  <p className="font-medium">{LABEL_STATUS[l.dariStatus]} → {LABEL_STATUS[l.keStatus]}</p>
                  <p className="text-xs text-slate-500">{aktor.get(l.aktorId)} ({NAMA_PERAN[l.peranAktor]}) · {fmt(l.dibuatAt)}</p>
                  {l.catatan && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2">{l.catatan}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
